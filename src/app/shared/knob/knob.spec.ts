import { describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { Knob, knobFraction, snapToStep } from './knob';

describe('knob math', () => {
  it('maps a value to its place in the range', () => {
    expect(knobFraction(60, 60, 180)).toBe(0);
    expect(knobFraction(120, 60, 180)).toBe(0.5);
    expect(knobFraction(180, 60, 180)).toBe(1);
    expect(knobFraction(-12, -12, 12)).toBe(0);
  });

  it('clamps out-of-range values and survives an empty range', () => {
    expect(knobFraction(500, 60, 180)).toBe(1);
    expect(knobFraction(5, 5, 5)).toBe(0);
  });

  it('snaps onto the step grid and into range', () => {
    expect(snapToStep(118.4, 60, 180, 1)).toBe(118);
    expect(snapToStep(0.333, 0, 1, 0.01)).toBe(0.33);
    expect(snapToStep(200, 60, 180, 1)).toBe(180);
    expect(snapToStep(-20, -12, 12, 1)).toBe(-12);
  });
});

describe('Knob', () => {
  function setup(value = 118) {
    TestBed.resetTestingModule();
    const fixture = TestBed.createComponent(Knob);
    fixture.componentRef.setInput('value', value);
    fixture.componentRef.setInput('min', 60);
    fixture.componentRef.setInput('max', 180);
    fixture.componentRef.setInput('step', 1);
    fixture.componentRef.setInput('defaultValue', 118);
    fixture.componentRef.setInput('ariaLabel', 'Tempo');
    fixture.detectChanges();

    const emitted: number[] = [];
    fixture.componentInstance.valueChange.subscribe((v) => emitted.push(v));
    const slider = fixture.nativeElement.querySelector('[role="slider"]') as HTMLElement;

    return { fixture, emitted, slider };
  }

  function key(el: HTMLElement, k: string) {
    el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  }

  it('is a labelled slider with its value', () => {
    const { slider } = setup();

    expect(slider.getAttribute('aria-label')).toBe('Tempo');
    expect(slider.getAttribute('aria-valuenow')).toBe('118');
    expect(slider.getAttribute('aria-valuemin')).toBe('60');
    expect(slider.getAttribute('aria-valuemax')).toBe('180');
  });

  it('steps with the arrow keys and jumps with Page and Home/End', () => {
    const { slider, emitted } = setup();

    key(slider, 'ArrowUp');
    key(slider, 'ArrowLeft');
    key(slider, 'PageUp');
    key(slider, 'Home');
    key(slider, 'End');

    expect(emitted).toEqual([119, 118, 128, 60, 180]);
  });

  it('counts fast repeats that arrive before the new value comes back', () => {
    const { slider, emitted } = setup();

    key(slider, 'ArrowUp');
    key(slider, 'ArrowUp');
    key(slider, 'ArrowUp');

    expect(emitted).toEqual([119, 120, 121]);
  });

  it('does not emit when the value cannot move', () => {
    const { slider, emitted } = setup(180);

    key(slider, 'ArrowUp');
    key(slider, 'End');

    expect(emitted).toEqual([]);
  });

  it('returns to the default on double-click', () => {
    const { slider, emitted } = setup(140);

    slider.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));

    expect(emitted).toEqual([118]);
  });

  it('a dim knob is not operable', () => {
    const { fixture, slider, emitted } = setup();
    fixture.componentRef.setInput('dim', true);
    fixture.detectChanges();

    key(slider, 'ArrowUp');

    expect(emitted).toEqual([]);
    expect(slider.getAttribute('tabindex')).toBe('-1');
  });
});
