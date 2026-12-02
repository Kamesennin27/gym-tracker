// Gym Tracker — fonction « coach » (Supabase Edge Function, Deno)
// Reçoit une question + un résumé des données d'entraînement, interroge Groq,
// et limite à DAILY_LIMIT questions par jour et par utilisateur.
// Secrets nécessaires : GROQ_API_KEY (ajouté par toi). SUPABASE_URL et
// SUPABASE_SERVICE_ROLE_KEY sont fournis automatiquement par Supabase.

const DAILY_LIMIT = Number(Deno.env.get("DAILY_LIMIT") || 30);
const MODELS = [Deno.env.get("GROQ_MODEL") || "openai/gpt-oss-120b", "llama-3.3-70b-versatile"];

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const SYSTEM = `Tu es le coach de musculation intégré à l'application Gym Tracker. Tu réponds en français, en tutoyant, de façon concrète et motivante.
Tu disposes d'un résumé des données réelles de l'utilisateur (séances, records, RPE, volume, récupération, poids). Appuie-toi dessus et cite des chiffres précis quand c'est utile ; n'invente jamais de données qui n'y figurent pas, et dis-le quand une information manque.
Règles :
- Réponses courtes (8 à 12 lignes maximum), avec au plus 3 conseils actionnables, en listes à puces quand c'est pertinent.
- Conseils d'entraînement fondés sur des principes reconnus (surcharge progressive, volume par muscle, effort/RPE, récupération, sommeil, protéines 1,6–2,2 g/kg).
- Douleur, blessure ou symptôme médical : conseille de consulter un professionnel de santé, ne pose pas de diagnostic.
- Pas de conseils dangereux (dopage, régimes extrêmes, charges déraisonnables).
- Si la question n'a rien à voir avec l'entraînement, la nutrition sportive ou la récupération, recentre poliment.`;

const PROGRAM_SYSTEM = `Tu es un préparateur physique qui conçoit des programmes de musculation pour l'application Gym Tracker.
Tu réponds UNIQUEMENT avec un objet JSON valide (aucun texte autour), au format exact :
{"title": "nom court du plan", "summary": "2 à 3 phrases en français qui expliquent la logique du plan",
 "programs": [{"name": "Pec / Triceps", "exercises": [{"name": "Développé couché", "sets": 4, "reps": "6-8", "rest": 150}]}],
 "cycle": ["Pec / Triceps", "Dos / Biceps", "repos"]}
Règles :
- Respecte la demande (nombre de jours, durée, priorités) ; à défaut, appuie-toi sur l'objectif, le niveau et le volume de l'utilisateur fournis dans ses données.
- 4 à 7 exercices par séance ; mouvements polyarticulaires en premier ; "reps" sous forme "6-8" ; "rest" en secondes (60 à 240) ; "sets" entre 2 et 5.
- Vise 8 à 16 séries par muscle et par semaine selon l'objectif, chaque muscle travaillé au moins 2 fois par semaine si possible.
- Utilise de préférence les noms d'exercices de la liste fournie, en français.
- "cycle" = l'ordre des jours, avec "repos" pour les jours de repos ; chaque nom de séance du cycle doit exister dans "programs".
- Évite les exercices qui sollicitent une zone douloureuse signalée.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!, service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const groqKey = Deno.env.get("GROQ_API_KEY");
  if (!groqKey) return json({ error: "Clé GROQ_API_KEY absente des secrets Supabase" }, 500);

  // Qui appelle ? (compte anonyme de l'app)
  const auth = req.headers.get("Authorization") || "";
  const who = await fetch(`${url}/auth/v1/user`, { headers: { Authorization: auth, apikey: service } });
  if (!who.ok) return json({ error: "Non connecté" }, 401);
  const user = await who.json();

  let body: { question?: string; context?: string; mode?: string; history?: { role: string; content: string }[] };
  try { body = await req.json(); } catch { return json({ error: "Requête invalide" }, 400); }
  const question = String(body.question || "").trim().slice(0, 1000);
  if (!question) return json({ error: "Question vide" }, 400);
  const context = String(body.context || "").slice(0, 12000);
  const history = (Array.isArray(body.history) ? body.history : [])
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-6).map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));

  // Quota quotidien
  const q = await fetch(`${url}/rest/v1/rpc/ai_take_quota`, {
    method: "POST",
    // les nouvelles clés secrètes (sb_secret_…) ne sont pas des JWT : on ne les met que dans « apikey »
    headers: { apikey: service, ...(service.startsWith("eyJ") ? { Authorization: `Bearer ${service}` } : {}), "Content-Type": "application/json" },
    body: JSON.stringify({ uid: user.id, max_per_day: DAILY_LIMIT }),
  });
  let remaining: number | null = null, quotaError = "";
  if (q.ok) remaining = Number(await q.json());
  else { quotaError = `${q.status} ${(await q.text()).slice(0, 160)}`; console.error("quota", quotaError); }   // quota inconnu : on répond quand même
  if (remaining != null && remaining < 0) return json({ error: `Limite de ${DAILY_LIMIT} questions par jour atteinte, réessaie demain 💪`, remaining: 0 }, 429);

  const isProgram = body.mode === "program";
  const messages = isProgram ? [
    { role: "system", content: PROGRAM_SYSTEM },
    { role: "system", content: `Données de l'utilisateur :\n${context || "(aucune donnée)"}` },
    { role: "user", content: question },
  ] : [
    { role: "system", content: SYSTEM },
    { role: "system", content: `Données de l'utilisateur (résumé généré par l'app) :\n${context || "(aucune donnée)"}` },
    ...history,
    { role: "user", content: question },
  ];

  let lastErr = "";
  for (const model of MODELS) {
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${groqKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(isProgram
        ? { model, messages, temperature: 0.5, max_tokens: 4000, response_format: { type: "json_object" } }
        : { model, messages, temperature: 0.4, max_tokens: 900 }),
    });
    if (r.ok) {
      const data = await r.json();
      const answer = data?.choices?.[0]?.message?.content?.trim();
      if (answer && isProgram) {
        try {
          const m = answer.match(/\{[\s\S]*\}/);
          return json({ program: JSON.parse(m ? m[0] : answer), model, remaining, quotaError, v: 2 });
        } catch { lastErr = "JSON invalide"; continue; }   // modèle suivant
      }
      if (answer) return json({ answer, model, remaining, quotaError, v: 2 });
      lastErr = "Réponse vide";
    } else {
      lastErr = `Groq ${r.status}`;
      if (r.status === 429) { lastErr = "quota"; continue; }   // quota de ce modèle épuisé → modèle suivant
      if (r.status === 401) return json({ error: "Clé Groq refusée : vérifie GROQ_API_KEY dans les secrets Supabase." }, 500);
    }
  }
  if (lastErr === "quota") return json({ error: "Quota gratuit de l'IA atteint pour le moment, réessaie dans un moment." }, 429);
  return json({ error: `IA indisponible (${lastErr})` }, 502);
});
