import { generateGeminiJson, generateGeminiText, isGeminiConfigured } from '../config/gemini.js';
import { buildMatchPayload, generateFallbackCommentary } from './cricketEngine.js';

const BLOCKED_TERMS = [
  'idiot',
  'stupid',
  'moron',
  'shut up',
  'hate you',
  'loser',
  'trash',
  'bitch',
  'fuck',
  'shit',
  'asshole',
  'bastard',
  'scam',
  'kill yourself',
  'racist',
  'slur',
];

function localModerationCheck(text) {
  const normalized = text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ');
  for (const term of BLOCKED_TERMS) {
    const regex = new RegExp(`\\b${term.replace(/\s+/g, '\\s+')}\\b`, 'i');
    if (regex.test(normalized)) {
      return { allowed: false, reason: 'Message contains abusive or disrespectful language.', source: 'filter' };
    }
  }
  return { allowed: true, reason: '', source: 'filter' };
}

export async function generateBallCommentary(ball, match) {
  const innings = match.innings[match.currentInningsIndex] || match.innings[0];
  const fallback = generateFallbackCommentary(ball, innings);

  if (!isGeminiConfigured()) {
    return { commentary: fallback, source: 'fallback' };
  }

  try {
    const prompt = `Match: ${match.title} (${match.format}, ${match.venue})
Innings ${ball.innings}: ${innings.battingCode} ${ball.scoreAfter.runs}/${ball.scoreAfter.wickets} in ${ball.scoreAfter.overs} overs (CRR ${ball.scoreAfter.runRate}).
Delivery ${ball.displayOver}: Bowler ${ball.bowler} to ${ball.batsman}.
Result: ${ball.outcomeLabel} (runs=${ball.runs}, extraType=${ball.extraType}, isWicket=${ball.isWicket}${ball.wicketType ? `, type=${ball.wicketType}` : ''}).
Write exactly ONE punchy, lively TV cricket commentary sentence (max 22 words). Do not invent any numbers beyond what is given.`;

    const text = await generateGeminiText({
      input: prompt,
      systemInstruction:
        'You are a crisp international cricket commentator. Return only one short vivid sentence strictly using the provided ball facts.',
      thinkingLevel: 'minimal',
    });

    if (text && text.length > 8) {
      return { commentary: text.replace(/^["']|["']$/g, '').trim(), source: 'gemini' };
    }
    return { commentary: fallback, source: 'fallback' };
  } catch (err) {
    console.warn(`[AI Commentary] Falling back: ${err.message}`);
    return { commentary: fallback, source: 'fallback' };
  }
}

export async function moderateChatMessage(message) {
  const quick = localModerationCheck(message);
  if (!quick.allowed) return quick;

  if (!isGeminiConfigured()) {
    return { allowed: true, reason: '', source: 'filter' };
  }

  try {
    const result = await generateGeminiJson({
      input: `Evaluate this live sports fan chat message for abuse, hate speech, harassment, profanity, or spam:\n"${message}"`,
      systemInstruction:
        'You are a strict live cricket fan chat moderator. Friendly banter and cheering are allowed. Block profanity, insults, slurs, harassment, threats, or spam.',
      schema: {
        type: 'object',
        properties: {
          allowed: { type: 'boolean' },
          reason: { type: 'string' },
        },
        required: ['allowed', 'reason'],
      },
      thinkingLevel: 'minimal',
    });

    return {
      allowed: Boolean(result.allowed),
      reason: result.allowed ? '' : result.reason || 'Message flagged by AI moderation.',
      source: 'gemini',
    };
  } catch (err) {
    console.warn(`[AI Moderation] Using local safety filter: ${err.message}`);
    return { allowed: true, reason: '', source: 'filter' };
  }
}

function answerFromStoredDataFallback(question, payload, recentBalls) {
  const q = question.toLowerCase();
  const { score, stats, activePlayers, inningsSummary, target, runsNeeded, ballsRemaining, resultText } = payload;

  if (q.includes('top scorer') || q.includes('highest') || q.includes('most runs') || q.includes('leading')) {
    if (!stats.topScorer) return 'No batsman has scored yet in this match.';
    const ts = stats.topScorer;
    return `${ts.name} (${ts.teamCode}) is the top scorer with ${ts.runs} runs off ${ts.balls} balls (${ts.fours} fours, ${ts.sixes} sixes, SR ${ts.strikeRate}).`;
  }

  if (q.includes('wicket') && (q.includes('who') || q.includes('bowler') || q.includes('best'))) {
    if (!stats.bestBowler) return 'No wickets have been taken yet.';
    const bb = stats.bestBowler;
    return `${bb.name} (${bb.teamCode}) leads the bowling with ${bb.wickets} wicket${bb.wickets === 1 ? '' : 's'} for ${bb.runs} runs in ${bb.oversFormatted} overs (Econ ${bb.economy}).`;
  }

  if (q.includes('wicket') || q.includes('out')) {
    const perInn = stats.wicketsPerInnings.map((i) => `${i.innings}: ${i.wickets}`).join(', ');
    return `${score.wickets} wicket${score.wickets === 1 ? '' : 's'} have fallen in the current innings (${score.battingCode} ${score.runs}/${score.wickets}). Match breakdown — ${perInn}.`;
  }

  if (q.includes('last over')) {
    const lo = score.lastCompletedOver;
    if (!lo) return 'The first over is still in progress, so no completed over is recorded yet.';
    return `Over ${lo.over} (bowled by ${lo.bowler}) produced ${lo.runs} run${lo.runs === 1 ? '' : 's'} and ${lo.wickets} wicket${lo.wickets === 1 ? '' : 's'} (${lo.outcomes.join(', ')}).`;
  }

  if (q.includes('run rate') || q.includes('crr') || q.includes('rrr')) {
    const rrrText =
      payload.requiredRunRate !== null
        ? ` The required run rate is ${payload.requiredRunRate} (${runsNeeded} needed from ${ballsRemaining} balls).`
        : '';
    return `The current run rate is ${score.runRate} (${score.battingCode} ${score.runs}/${score.wickets} in ${score.overs} overs).${rrrText}`;
  }

  if (q.includes('batsm') || q.includes('batting') || q.includes('crease') || q.includes('striker')) {
    const s = activePlayers.striker;
    const ns = activePlayers.nonStriker;
    return `At the crease: ${s?.name} on ${s?.runs} (${s?.balls}b)${ns ? ` and ${ns.name} on ${ns.runs} (${ns.balls}b)` : ''}.`;
  }

  if (q.includes('bowler') || q.includes('bowling')) {
    const b = activePlayers.bowler;
    return b
      ? `Currently bowling: ${b.name} — ${b.oversFormatted} overs, ${b.runs} runs, ${b.wickets} wicket${b.wickets === 1 ? '' : 's'} (Econ ${b.economy}).`
      : 'No active bowler recorded.';
  }

  if (q.includes('target') || q.includes('need') || q.includes('win') || q.includes('result')) {
    if (resultText) return resultText;
    if (target) return `${score.battingCode} need ${runsNeeded} more runs from ${ballsRemaining} balls to chase ${target}.`;
    return `This is the 1st innings; ${score.battingCode} are currently ${score.runs}/${score.wickets} in ${score.overs} overs.`;
  }

  if (q.includes('last ball') || q.includes('recent')) {
    const last = recentBalls[recentBalls.length - 1];
    if (!last) return 'Waiting for the first delivery.';
    return `Last ball (${last.displayOver}): ${last.bowler} to ${last.batsman} — ${last.outcomeLabel}. ${last.commentary}`;
  }

  const innLine = inningsSummary
    .filter((i) => i.legalBalls > 0 || i.runs > 0)
    .map((i) => `${i.battingCode} ${i.runs}/${i.wickets} (${i.overs} ov)`)
    .join(' vs ');

  return `${payload.title}: ${innLine || `${score.battingCode} ${score.runs}/${score.wickets}`}. Current run rate is ${score.runRate}. Top scorer: ${stats.topScorer ? `${stats.topScorer.name} (${stats.topScorer.runs}*)` : 'N/A'}.`;
}

export async function askTheMatch(question, match, allBalls = []) {
  const payload = buildMatchPayload(match);
  const recentBalls = allBalls.slice(-12);

  if (!isGeminiConfigured()) {
    return {
      answer: answerFromStoredDataFallback(question, payload, recentBalls),
      source: 'grounded-engine',
    };
  }

  try {
    const context = {
      match: payload.title,
      status: payload.status,
      resultText: payload.resultText,
      target: payload.target,
      runsNeeded: payload.runsNeeded,
      ballsRemaining: payload.ballsRemaining,
      requiredRunRate: payload.requiredRunRate,
      currentScore: payload.score,
      activePlayers: payload.activePlayers,
      topScorer: payload.stats.topScorer,
      bestBowler: payload.stats.bestBowler,
      lastOver: payload.score.lastCompletedOver,
      wicketsPerInnings: payload.stats.wicketsPerInnings,
      battingScorecard: payload.inningsSummary.map((i) => ({
        team: i.battingCode,
        score: `${i.runs}/${i.wickets} (${i.overs})`,
        extras: i.extras.total,
        batters: i.battingStats
          .filter((b) => b.hasBatted || b.balls > 0)
          .map((b) => `${b.name}: ${b.runs}(${b.balls}b, ${b.fours}x4, ${b.sixes}x6${b.isOut ? ', out' : ', not out'})`),
        bowlers: i.bowlingStats
          .filter((bw) => bw.balls > 0)
          .map((bw) => `${bw.name}: ${bw.wickets}-${bw.runs} (${bw.oversFormatted} ov, econ ${bw.economy})`),
      })),
      recentDeliveries: recentBalls.map((b) => `${b.displayOver} ${b.bowler} to ${b.batsman}: ${b.outcomeLabel} (${b.scoreAfter.runs}/${b.scoreAfter.wickets})`),
    };

    const text = await generateGeminiText({
      input: `Question: ${question}\n\nStored Match Data (JSON):\n${JSON.stringify(context)}`,
      systemInstruction:
        'You are Krikbuzz Live Match Analyst. Answer strictly and concisely (1-3 sentences) using ONLY the provided Stored Match Data JSON. NEVER invent, guess, or alter any score, wicket, player stat, or over figure. If a statistic is not in the JSON, explicitly state it is not yet recorded.',
      thinkingLevel: 'minimal',
    });

    if (text) {
      return { answer: text, source: 'gemini' };
    }
    return { answer: answerFromStoredDataFallback(question, payload, recentBalls), source: 'grounded-engine' };
  } catch (err) {
    console.warn(`[Ask The Match] Using grounded fallback: ${err.message}`);
    return {
      answer: answerFromStoredDataFallback(question, payload, recentBalls),
      source: 'grounded-engine',
    };
  }
}

export async function generateInningsHighlights(match, allBalls = []) {
  const payload = buildMatchPayload(match);
  const { score, stats } = payload;

  const fallbackHighlights = [];
  if (stats.topScorer) {
    fallbackHighlights.push(
      `${stats.topScorer.name} leads the batting with ${stats.topScorer.runs} off ${stats.topScorer.balls} balls (${stats.topScorer.fours} fours, ${stats.topScorer.sixes} sixes).`
    );
  }
  if (stats.bestBowler) {
    fallbackHighlights.push(
      `${stats.bestBowler.name} has taken ${stats.bestBowler.wickets} wicket${stats.bestBowler.wickets === 1 ? '' : 's'} for ${stats.bestBowler.runs} runs in ${stats.bestBowler.oversFormatted} overs.`
    );
  }
  const bigOver = stats.allOverSummaries.slice().sort((a, b) => b.runs - a.runs)[0];
  if (bigOver) {
    fallbackHighlights.push(
      `Highest-scoring over so far: Over ${bigOver.over} (Innings ${bigOver.innings}) yielded ${bigOver.runs} runs off ${bigOver.bowler}.`
    );
  } else {
    fallbackHighlights.push(
      `${score.battingCode} are scoring at ${score.runRate} runs per over after ${score.overs} overs.`
    );
  }

  const fallbackSummary = {
    inningsNumber: payload.currentInningsNumber,
    summary: `${score.battingTeam} are ${score.runs}/${score.wickets} in ${score.overs} overs at a run rate of ${score.runRate}.`,
    highlights: fallbackHighlights.slice(0, 3),
    generatedAt: new Date().toISOString(),
    source: 'stats-engine',
  };

  if (!isGeminiConfigured()) return fallbackSummary;

  try {
    const context = {
      score,
      topScorer: stats.topScorer,
      bestBowler: stats.bestBowler,
      overSummaries: stats.allOverSummaries.slice(-10),
      lastWickets: allBalls.filter((b) => b.isWicket).slice(-4).map((b) => `${b.displayOver}: ${b.dismissedPlayer} out (${b.bowler})`),
      lastBoundaries: allBalls.filter((b) => b.runs >= 4).slice(-4).map((b) => `${b.displayOver}: ${b.batsman} hit ${b.runs}`),
    };

    const parsed = await generateGeminiJson({
      input: `Generate a concise innings summary and EXACTLY 3 factual match highlights from this real match data:\n${JSON.stringify(context)}`,
      systemInstruction:
        'You are a cricket broadcast editor. Produce a 1-sentence summary and exactly 3 concise factual highlights grounded strictly in the provided data.',
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          highlights: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        required: ['summary', 'highlights'],
      },
      thinkingLevel: 'minimal',
    });

    return {
      inningsNumber: payload.currentInningsNumber,
      summary: parsed.summary || fallbackSummary.summary,
      highlights: Array.isArray(parsed.highlights) && parsed.highlights.length > 0
        ? parsed.highlights.slice(0, 3)
        : fallbackSummary.highlights,
      generatedAt: new Date().toISOString(),
      source: 'gemini',
    };
  } catch (err) {
    console.warn(`[AI Highlights] Falling back: ${err.message}`);
    return fallbackSummary;
  }
}
