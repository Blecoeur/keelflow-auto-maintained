import express from 'express'
import nodesController from '../../controllers/nodes'
import { publicRouteRateLimiter } from '../../utils/rateLimit'
const router = express.Router()

// CREATE

// READ
router.get(['/', '/:name'], publicRouteRateLimiter, nodesController.getSingleNodeIcon)

// UPDATE

// DELETE

export default router
