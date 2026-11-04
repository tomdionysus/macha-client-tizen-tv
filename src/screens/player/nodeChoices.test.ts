import { describe, expect, it } from 'vitest';
import type { EndpointCandidate } from '@machafoundation/core';
import { nodeName, playerNodeChoices } from './nodeChoices';

function candidate(id: string, baseUrl: string, ready = true, nodeId?: string): EndpointCandidate {
  return {
    endpoint: { id, baseUrl, source: 'bootstrap', ...(nodeId ? { nodeId } : {}) },
    health: { consecutiveFailures: ready ? 0 : 1 },
    ready,
  } as EndpointCandidate;
}

describe('playerNodeChoices', () => {
  it("labels a node by the cluster's name for it where core knows it, from any of its addresses", () => {
    const names: Record<string, string> = { lan: 'Node 3' };
    const choices = playerNodeChoices(
      [candidate('wan', 'https://node-5.example.net', true, 'gbni'), candidate('lan', 'http://192.0.2.44:7438', true, 'gbni'), candidate('fi', 'http://192.0.2.35:7438', true, 'fi')],
      undefined,
      (endpointId) => names[endpointId],
    );
    expect(choices.map((choice) => choice.label)).toEqual(['192.0.2.35', 'Node 3']);
  });

  it('labels a node by its host, because that is what the Status screen calls it', () => {
    const choices = playerNodeChoices([candidate('a', 'https://node-5.example.net:7438')]);
    expect(choices[0].label).toBe('node-5.example.net');
  });

  it('adds the port only where a host alone would name two nodes', () => {
    const choices = playerNodeChoices([
      candidate('a', 'http://192.0.2.1:7438'),
      candidate('b', 'http://192.0.2.1:7439'),
      candidate('c', 'http://192.0.2.2:7438'),
    ]);
    expect(choices.map((choice) => choice.label)).toEqual(['192.0.2.1:7438', '192.0.2.1:7439', '192.0.2.2']);
  });

  it('calls the same-origin endpoint what the Status screen calls it', () => {
    expect(playerNodeChoices([candidate('a', '')])[0].label).toBe('same origin');
  });

  it('falls back to the configured string rather than inventing a label', () => {
    expect(playerNodeChoices([candidate('a', 'not a url')])[0].label).toBe('not a url');
  });

  it('marks the node serving this generation and only that one', () => {
    const choices = playerNodeChoices(
      [candidate('a', 'http://a.test:7438'), candidate('b', 'http://b.test:7438')],
      'b',
    );
    expect(choices.map((choice) => choice.active)).toEqual([false, true]);
    expect(choices[1].detail).toContain('serving this stream');
  });

  it('marks nothing active when the generation has no endpoint provenance', () => {
    const choices = playerNodeChoices([candidate('a', 'http://a.test:7438')]);
    expect(choices[0].active).toBe(false);
  });

  it('says why a cooling node is not worth asking for', () => {
    const choices = playerNodeChoices([candidate('a', 'http://a.test:7438', false)]);
    expect(choices[0].ready).toBe(false);
    expect(choices[0].detail).toContain('cooling down');
  });

  it('shows one pill for a node reachable at two addresses', () => {
    const choices = playerNodeChoices([
      candidate('lan', 'http://192.0.2.44:7438', true, 'node-1'),
      candidate('wan', 'https://node-5.example.net', true, 'node-1'),
      candidate('other', 'http://192.0.2.34:7438', true, 'node-2'),
    ]);
    expect(choices).toHaveLength(2);
    const node = choices.find((choice) => choice.id === 'node-1')!;
    expect(node.endpointIds).toEqual(['lan', 'wan']);
    expect(node.label).toBe('node-5.example.net');
    expect(node.detail).toContain('192.0.2.44:7438');
  });

  it('is active when any address of the node is serving the stream', () => {
    const choices = playerNodeChoices([
      candidate('lan', 'http://192.0.2.44:7438', true, 'node-1'),
      candidate('wan', 'https://node-5.example.net', true, 'node-1'),
    ], 'wan');
    expect(choices[0].active).toBe(true);
  });

  it('is ready when any address of the node is, since either door will do', () => {
    const choices = playerNodeChoices([
      candidate('lan', 'http://192.0.2.44:7438', false, 'node-1'),
      candidate('wan', 'https://node-5.example.net', true, 'node-1'),
    ]);
    expect(choices[0].ready).toBe(true);
  });

  it('leaves an unidentified endpoint on its own rather than guessing whose it is', () => {
    const choices = playerNodeChoices([
      candidate('lan', 'http://192.0.2.44:7438'),
      candidate('wan', 'https://node-5.example.net'),
    ]);
    expect(choices).toHaveLength(2);
  });

  it('draws in the same order whatever order the registry ranked them in', () => {
    const order = (ids: string[]) => playerNodeChoices(
      ids.map((id) => candidate(id, `http://${id}.test:7438`)),
    ).map((choice) => choice.label);
    expect(order(['c', 'a', 'b'])).toEqual(['a.test', 'b.test', 'c.test']);
    expect(order(['b', 'c', 'a'])).toEqual(['a.test', 'b.test', 'c.test']);
  });

  it('sorts addresses by number rather than by digit, which is the whole point with dozens', () => {
    const choices = playerNodeChoices([
      candidate('a', 'http://192.0.2.44:7438'),
      candidate('b', 'http://192.0.2.9:7438'),
      candidate('c', 'http://192.0.2.10:7438'),
      candidate('d', 'http://192.0.2.34:7438'),
    ]);
    expect(choices.map((choice) => choice.label)).toEqual(['192.0.2.9', '192.0.2.10', '192.0.2.34', '192.0.2.44']);
  });

  it('orders names without caring about case', () => {
    const choices = playerNodeChoices([
      candidate('a', 'https://Zulu.example.net'),
      candidate('b', 'https://alpha.example.net'),
      candidate('c', 'not a url: Beta'),
    ]);
    expect(choices.map((choice) => choice.label)).toEqual(['alpha.example.net', 'not a url: Beta', 'zulu.example.net']);
  });

  it('breaks a tie on identity, so two nodes sharing a label never swap places', () => {
    const one = playerNodeChoices([candidate('b', ''), candidate('a', '')]).map((choice) => choice.id);
    const two = playerNodeChoices([candidate('a', ''), candidate('b', '')]).map((choice) => choice.id);
    expect(one).toEqual(['a', 'b']);
    expect(two).toEqual(['a', 'b']);
  });

  it('leaves the node being streamed from where it belongs rather than floating it to the top', () => {
    const choices = playerNodeChoices([
      candidate('a', 'http://alpha.test:7438'),
      candidate('z', 'http://zulu.test:7438'),
    ], 'z');
    expect(choices.map((choice) => choice.label)).toEqual(['alpha.test', 'zulu.test']);
    expect(choices[1].active).toBe(true);
  });
});

describe('what the player calls the node serving a stream', () => {
  it('is the host, without the scheme or the port', () => {
    expect(nodeName('http://192.0.2.35:7438')).toBe('192.0.2.35');
    expect(nodeName('https://node-5.example.net')).toBe('node-5.example.net');
  });

  it('shows an address it cannot parse as it is, and nothing for no address', () => {
    expect(nodeName('not a url')).toBe('not a url');
    // Parses, but names no host: never an empty name.
    expect(nodeName('file:///srv/macha')).toBe('file:///srv/macha');
    expect(nodeName(undefined)).toBeUndefined();
  });
});
