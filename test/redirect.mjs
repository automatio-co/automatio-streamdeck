// Loaded before the plugin: calls to automatio.ai go to the stand-in of the test. The plugin itself stays unchanged.
const real = globalThis.fetch
globalThis.fetch = (url, options) => real(String(url).replace('https://automatio.ai', process.env.TEST_API), options)
