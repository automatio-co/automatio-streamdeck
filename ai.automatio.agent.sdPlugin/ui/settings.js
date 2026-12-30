const { streamDeckClient } = SDPIComponents
const test = document.getElementById('test')

test.addEventListener('click', () => {
	test.textContent = 'Testing'
	streamDeckClient.send('sendToPlugin', 'testKey')
})

streamDeckClient.sendToPropertyInspector.subscribe(({ payload }) => {
	if (payload?.keyTest) test.textContent = payload.keyTest
})

document.getElementById('create').addEventListener('click', () => {
	streamDeckClient.send('openUrl', { url: 'https://automatio.ai/integrations?tab=api-keys' })
})
