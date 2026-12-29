import test from 'node:test';
import assert from 'node:assert/strict';
import { remoteWins, shouldAcknowledge } from '../src/offline/merge.js';

test('conflict resolution keeps the record with the later edit time', () => {
    assert.equal(remoteWins({ modifiedAt: 20 }, { modifiedAt: 21 }), true);
    assert.equal(remoteWins({ modifiedAt: 21 }, { modifiedAt: 20 }), false);
});

test('an upload is acknowledged only when the server has that revision or newer', () => {
    const pending = { modifiedAt: 30 };
    assert.equal(shouldAcknowledge(pending, { modifiedAt: 30 }), true);
    assert.equal(shouldAcknowledge(pending, { modifiedAt: 29 }), false);
    assert.equal(shouldAcknowledge(pending, null), false);
});
