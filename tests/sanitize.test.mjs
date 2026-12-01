import test from 'node:test';
import assert from 'node:assert/strict';
import {renderReadme} from '../lib/github/documents.mjs';

const source = {
  path: 'README.md',
  sourceUrl: 'https://github.com/owner/repo/blob/main/README.md',
  rawUrl: 'https://raw.githubusercontent.com/owner/repo/main/README.md',
};

const render = (markdown) => renderReadme({...source, markdown}, 'owner/repo');

test('strips scripts, event handlers and executable URLs from upstream markdown', async () => {
  const {html} = await render(`
# Title

<script>alert(1)</script>

<img src="x" onerror="alert(2)">
<iframe src="https://example.com"></iframe>

<a href="javascript:alert(3)">click</a>

[link](javascript:alert(4))
[data](data:text/html;base64,PHNjcmlwdD5hbGVydCg1KTwvc2NyaXB0Pg==)

![img](javascript:alert(6))
`);

  assert.doesNotMatch(html, /<script/i, 'script tags must not survive');
  assert.doesNotMatch(html, /<iframe/i, 'iframes must not survive');
  assert.doesNotMatch(html, /\son[a-z]+=/i, 'event handler attributes must not survive');
  assert.doesNotMatch(html, /javascript:/i, 'javascript: URLs must not survive');
  assert.doesNotMatch(html, /vbscript:/i, 'vbscript: URLs must not survive');
  assert.doesNotMatch(html, /data:text\/html/i, 'data:text/html URLs must not survive');
});

test('keeps ordinary markdown output intact', async () => {
  const {html} = await render('# Title\n\nA [link](https://example.com) and `code`.\n');
  assert.match(html, /<h1[^>]*>Title<\/h1>/);
  assert.match(html, /href="https:\/\/example\.com"/);
  assert.match(html, /<code>code<\/code>/);
});
