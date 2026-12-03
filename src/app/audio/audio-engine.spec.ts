import { TestBed } from '@angular/core/testing';
import { AudioEngine } from './audio-engine';
import { tracksFromKit } from '../core/kit';
import { DEFAULT_KIT_ID, getKit } from '../core/kits';

/**
 * These tests avoid runtime audio (no AudioContext in jsdom): they cover the
 * pure/mirror surface. unlock()/play()/audition() are exercised manually / e2e.
 */
describe('AudioEngine', () => {
  let engine: AudioEngine;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    engine = TestBed.inject(AudioEngine);
  });

  it('starts with the playhead at 0', () => {
    expect(engine.currentStep()).toBe(0);
  });

  it('setBpm before start does not throw', () => {
    expect(() => engine.setBpm(140)).not.toThrow();
  });

  it('loadPattern accepts the kit', () => {
    expect(() => engine.loadPattern(tracksFromKit(getKit(DEFAULT_KIT_ID)))).not.toThrow();
  });
});
