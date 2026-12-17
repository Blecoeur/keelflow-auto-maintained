import express from 'express'
import customMcpServersController from '../../controllers/custom-mcp-servers'
import { checkAnyPermission, checkPermission } from '../../identity'
import { authRouteRateLimiter } from '../../utils/rateLimit'

const router = express.Router()

// CREATE
router.post('/', authRouteRateLimiter, checkPermission('tools:create'), customMcpServersController.createCustomMcpServer)

// READ
router.get('/', checkPermission('tools:view'), customMcpServersController.getAllCustomMcpServers)
router.get('/:id', checkPermission('tools:view'), customMcpServersController.getCustomMcpServerById)
router.get('/:id/tools', checkPermission('tools:view'), customMcpServersController.getDiscoveredTools)

// UPDATE
router.put('/:id', authRouteRateLimiter, checkAnyPermission('tools:update,tools:create'), customMcpServersController.updateCustomMcpServer)

// AUTHORIZE (connect to server & discover tools)
router.post(
    '/:id/authorize',
    authRouteRateLimiter,
    checkAnyPermission('tools:update,tools:create'),
    customMcpServersController.authorizeCustomMcpServer
)

// DELETE
router.delete('/:id', checkPermission('tools:delete'), customMcpServersController.deleteCustomMcpServer)

export default router
