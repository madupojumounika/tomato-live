import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/auth.js';
import { answerSupportQuestion } from '../services/ai-support.service.js';

export const supportRouter = Router();

const askSchema = z.object({
  question: z.string().min(2).max(1000),
  orderId: z.string().optional(),
  restaurantId: z.string().uuid().optional()
});

supportRouter.post('/ask', authenticate, async (req, res, next) => {
  try {
    const body = askSchema.parse(req.body);
    const result = await answerSupportQuestion(body.question, req.user!, {
      orderId: body.orderId,
      restaurantId: body.restaurantId
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});
