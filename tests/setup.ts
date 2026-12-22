import {afterEach} from 'vitest';
import {cleanup} from '@testing-library/react';
// jsdom has no layout: the tutorial scrolls its target into view.
Element.prototype.scrollIntoView=()=>{};
afterEach(()=>{cleanup();localStorage.clear()});
