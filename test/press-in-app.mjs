// Changes the copy of the plugin that the real app runs in the test:
// it calls the stand-in on this machine instead of automatio.ai, and each key is pressed once, eight seconds after
// it appears, because the app offers no way to press a key without a deck. On these machines the app also cannot
// store the settings of a plugin ("CryptGenKey: Invalid algorithm specified"), so the key for the API is given here.
import { readFileSync, writeFileSync } from 'node:fs'

const file = 'ai.automatio.agent.sdPlugin/bin/plugin.js'
let code = readFileSync(file, 'utf8')
const change = (from, to) => {
	if (!code.includes(from)) throw new Error(`The plugin has no ${from}`)
	code = code.replaceAll(from, to)
}
change('"https://automatio.ai"', '"http://127.0.0.1:8099"')
change('dist_default.settings.getGlobalSettings()', '({ apiKey: "good-key" })')
for (const name of ['RunTask', 'SearchWeb']) change(`registerAction(new ${name}())`, `registerAction(pressed(new ${name}()))`)
code += `
function pressed(action) {
  const appear = action.onWillAppear.bind(action);
  let done = false;
  action.onWillAppear = (ev) => {
    appear(ev);
    if (done) return;
    done = true;
    setTimeout(() => { action.onKeyDown(ev); void action.onKeyUp(ev); }, 8000);
  };
  return action;
}
`
writeFileSync(file, code)
