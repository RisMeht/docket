// Local stand-in for the AI endpoint, used only while recording demo footage
// (this Mac has no AI key). OpenAI-compatible chat completions, streaming or not.
// The answers are written from the seeded demo student's real data.
// Start: node scripts/fake-ai.mjs  (port 4011), then run Docket with
// GEMINI_API_KEY=local-demo GEMINI_API_URL=http://localhost:4011/v1/chat/completions
import http from "node:http";

const ANSWERS = [
  [/tonight|today|what.*(do|due)|start/i,
    "Tonight you have 1 thing left: **Gatsby chapter 5 annotations** (English 11), about 30 min. Problem set 7.3 is already done.\n\nYou're also missing **Cell respiration lab report** (AP Biology, 50 pts). Do that first: it's worth the most."],
  [/grade|bio|test|study/i,
    "Your AP Biology grade is **91.4% (A-)**. The **Unit 4 test** is Friday at 9 AM and counts for 100 points.\n\nI made you a deck from your notes: **Unit 4: cell respiration**, 6 cards. Want to study it now?"],
  [/[\s\S]*/, "You have **14 assignments** in the next week across 6 classes. The busiest day is **Friday**: Unit 4 test, Essay draft and the Spanish presentation."],
];

http.createServer(async (req, res) => {
  let raw = ""; for await (const c of req) raw += c;
  let body = {}; try { body = JSON.parse(raw); } catch {}
  const users = (body.messages || []).filter((m) => m.role === "user");
  const last = String(users.at(-1)?.content ?? "");
  if (body.response_format) {
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ choices: [{ message: { content: "{}" }, finish_reason: "stop" }] }));
  }
  const text = (ANSWERS.find(([re]) => re.test(last)) ?? ANSWERS.at(-1))[1];
  if (!body.stream) {
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ choices: [{ message: { role: "assistant", content: text }, finish_reason: "stop" }], usage: { prompt_tokens: 1, completion_tokens: 1 } }));
  }
  res.writeHead(200, { "Content-Type": "text/event-stream" });
  const words = text.split(/(?<=\s)/);
  for (const w of words) { res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: w } }] })}\n\n`); await new Promise((r) => setTimeout(r, 28)); }
  res.write(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: "stop" }], usage: { prompt_tokens: 1, completion_tokens: 1 } })}\n\n`);
  res.end("data: [DONE]\n\n");
}).listen(4011, () => console.log("fake AI on 4011"));
