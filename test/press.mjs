// Places the two actions on the MCP Deck, the virtual deck of the app, and presses them there.
import { connect } from './mcp.mjs'

const mcp = connect()
await mcp.start()
for (const tool of await mcp.tools()) console.log('TOOL', tool.name, JSON.stringify(tool.inputSchema.properties ?? {}))
const { devices } = await mcp.call('device_list')
console.log(JSON.stringify(devices))
mcp.close()
