import { addChatMessage, getChatMessages, getMatch } from '../services/store.js';
import { moderateChatMessage } from '../services/aiService.js';
import { broadcastToMatch } from '../services/realtime.js';
import { validateMatchId } from './matchController.js';

export async function getChat(req, res, next) {
  try {
    const matchId = validateMatchId(req.params.id);
    if (!matchId) return res.status(400).json({ error: 'Invalid match ID.' });

    const messages = await getChatMessages(matchId, 80);
    res.json({ messages });
  } catch (err) {
    next(err);
  }
}

export async function postChat(req, res, next) {
  try {
    const matchId = validateMatchId(req.params.id);
    if (!matchId) return res.status(400).json({ error: 'Invalid match ID.' });

    const match = await getMatch(matchId);
    if (!match) return res.status(404).json({ error: 'Match not found.' });

    const rawMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const clientId = typeof req.body?.clientId === 'string' ? req.body.clientId.trim().slice(0, 64) : 'anonymous';
    const username = typeof req.body?.username === 'string' ? req.body.username.trim().slice(0, 32) : 'Fan';

    if (!rawMessage) {
      return res.status(400).json({ error: 'Message cannot be empty.' });
    }
    if (rawMessage.length > 280) {
      return res.status(400).json({ error: 'Message must be 280 characters or fewer.' });
    }

    const moderation = await moderateChatMessage(rawMessage);
    if (!moderation.allowed) {
      return res.status(403).json({
        error: moderation.reason || 'Message blocked by AI moderation.',
        blocked: true,
        source: moderation.source,
      });
    }

    const saved = await addChatMessage({
      matchId,
      clientId,
      username,
      message: rawMessage,
      moderated: moderation.source === 'gemini',
    });

    broadcastToMatch(matchId, 'chat:message', { message: saved });
    res.status(201).json({ message: saved });
  } catch (err) {
    next(err);
  }
}
