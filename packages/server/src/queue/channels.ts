// Canonical Redis channel name for a chat execution.
//
// chatId values arrive from HTTP requests and were previously used verbatim as the
// pub/sub channel name, so a crafted chatId could inject delimiters or control
// characters into the channel (and into log lines that interpolate it). Both the
// publisher and the subscriber must derive the channel through this helper so the
// two sides always agree on the wire name.
const CHAT_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/
const CHANNEL_PREFIX = 'keelflow:chat:'

export const chatChannel = (chatId: string): string => {
    if (typeof chatId !== 'string' || !CHAT_ID_PATTERN.test(chatId)) {
        throw new Error('Invalid chatId for Redis channel')
    }
    return `${CHANNEL_PREFIX}${chatId}`
}
