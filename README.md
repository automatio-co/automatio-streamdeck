# Automatio for Stream Deck

One key starts a task for the AI agent [Automatio](https://automatio.ai) and shows the answer.

| Action | A press | Holding the key |
| --- | --- | --- |
| **Run a Task** | Gives your task to the agent. The key shows the time while it works, then the answer. | Opens the task on automatio.ai, with everything the agent did |
| **Search the Web** | Shows the title of the first result | Opens that page |

Examples for a task:

- *Open https://example.com and say if the page works. Answer OK or DOWN.*
- *What is the newest version of Node.js? Answer only the number.*
- *Will it rain in Tallinn tomorrow? Answer yes or no and the temperature.*

![The Stream Deck app with two keys of this plugin: one says OK, the other shows a weather page](docs/stream-deck.png)

## Set it up

1. Create an API key at https://automatio.ai/integrations?tab=api-keys. Tick **Agent runs** and then **Data tools** below it.
2. Drag one of the two actions onto a key and paste the API key into its settings. All keys share it, so once is enough.
3. Write the task or the search. **Test the key** tells you if the API key works.

A press while the key is working does nothing, so a double press starts one task. A running task goes on when you change the page or the profile.

It needs Stream Deck 7.1 or newer and an Automatio account. A new account starts with 1,000 free credits, no card needed. Each run uses credits.

Stream Deck keeps the API key in the settings of the plugin, not in the keys, so it is not part of an exported profile. The plugin talks to automatio.ai only.

## Work on it

```
npm install
npm run check
npm run build
npm test
npm run validate
npm run pack
```

The tests start the built plugin and play both Stream Deck and the Automatio API. A second job on GitHub starts the plugin in the real Stream Deck app on Windows.

MIT License. The settings pages use [sdpi-components](https://sdpi-components.dev) by Corsair Memory Inc. (MIT). Automatio, support@automatio.ai
