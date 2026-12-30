import assert from 'node:assert/strict'
import { test } from 'node:test'
import { answerPicture, asImage } from '../build/picture.js'
import { fit, wrap } from '../build/text.js'

test('short text is large, long text is small and cut off', () => {
	assert.deepEqual(fit('OK', 130, 130, [40, 20]), { size: 40, lines: ['OK'] })
	const long = fit('word '.repeat(200), 130, 130, [40, 20])
	assert.equal(long.size, 20)
	assert.equal(long.lines.length, 5)
	assert.match(long.lines[4], /…$/)
})

test('a word that is too long is broken, not lost', () => {
	assert.equal(wrap('a'.repeat(50), 5).join(''), 'a'.repeat(50))
})

test('text cannot break the picture', () => {
	const svg = decodeURIComponent(asImage(answerPicture('a&b', '<script>"x"\u0001</script> 日本語 🙂')))
	assert.ok(!svg.includes('<script>'))
	assert.ok(!svg.includes('\u0001'))
	assert.ok(svg.includes('a&amp;b'))
})
