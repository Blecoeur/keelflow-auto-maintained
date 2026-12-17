import express from 'express'
import componentsCredentialsController from '../../controllers/components-credentials'
import { publicRouteRateLimiter } from '../../utils/rateLimit'
const router = express.Router()

// CREATE

// READ
router.get(['/', '/:name'], publicRouteRateLimiter, componentsCredentialsController.getSingleComponentsCredentialIcon)

// UPDATE

// DELETE

export default router
