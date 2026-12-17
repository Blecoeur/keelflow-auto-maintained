import express from 'express'
import apikeyController from '../../controllers/apikey'
import { authRouteRateLimiter } from '../../utils/rateLimit'
const router = express.Router()

// READ
router.get(['/apikey/', '/apikey/:apikey'], authRouteRateLimiter, apikeyController.verifyApiKey)

export default router
