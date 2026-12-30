// The stand-in for the Automatio API on a fixed port, for the test in the real app.
import { startApi } from './stream-deck.mjs'

const api = await startApi(8099)
console.log(`API at ${api.url}`)
