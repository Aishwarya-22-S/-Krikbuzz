import { getAllBalls, getMatch, saveMatch } from '../services/store.js';
import { askTheMatch, generateInningsHighlights } from '../services/aiService.js';
import { isGeminiConfigured } from '../config/gemini.js';
import { validateMatchId } from './matchController.js';

export async function askMatchQuestion(req, res, next) {
  try {
    const matchId = validateMatchId(req.params.id);
    if (!matchId) return res.status(400).json({ error: 'Invalid match ID.' });

    const match = await getMatch(matchId);
    if (!match) return res.status(404).json({ error: 'Match not found.' });

    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    if (!question) {
      return res.status(400).json({ error: 'Question cannot be empty.' });
    }
    if (question.length > 300) {
      return res.status(400).json({ error: 'Question must be 300 characters or fewer.' });
    }

    const allBalls = await getAllBalls(matchId);
    const result = await askTheMatch(question, match, allBalls);

    res.json({
      answer: result.answer,
      source: result.source,
      matchId,
      lastSeq: match.lastSeq,
    });
  } catch (err) {
    next(err);
  }
}

export async function getInningsSummary(req, res, next) {
  try {
    const matchId = validateMatchId(req.params.id);
    if (!matchId) return res.status(400).json({ error: 'Invalid match ID.' });

    const match = await getMatch(matchId);
    if (!match) return res.status(404).json({ error: 'Match not found.' });

    const refresh = req.query?.refresh === 'true';
    if (!refresh && match.aiSummary?.highlights?.length > 0) {
      return res.json({
        summary: match.aiSummary,
        aiConfigured: isGeminiConfigured(),
      });
    }

    const balls = await getAllBalls(matchId);
    const summary = await generateInningsHighlights(match, balls);
    match.aiSummary = summary;
    await saveMatch(match);

    res.json({
      summary,
      aiConfigured: isGeminiConfigured(),
    });
  } catch (err) {
    next(err);
  }
}
