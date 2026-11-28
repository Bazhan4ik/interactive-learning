/** The MCP App view: shown by the chat host in an iframe for each `show_scene` call. */
import { mount } from 'svelte';
import View from './View.svelte';

mount(View, { target: document.getElementById('app')! });
