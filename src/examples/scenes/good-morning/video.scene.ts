/**
 * Good morning: a text is sent, an hour passes, no reply.
 *
 * Two shots, the chat app and a close-up of the person, with hard cuts
 * between them: a cut is a zero-length phase, so its progress jumps from 0
 * to 1. The "1 hour later" card sits on a faded-out frame.
 */
import { colors, defineScene, fadeIn, group, text, vec, type Vec2 } from '#engine';
import { blendExpressions, chatScreen, expressions, phone, stickFigure } from '#library';

const MESSAGE = 'Hey goodmorning!';

const SCREEN = { center: [0, 0], width: 10, height: 9 } as const;

const PERSON: Vec2 = [0, -11.5]; // feet far below the frame: only head and shoulders show
const HAND_UP: Vec2 = [2.3, -2.6];
const HAND_DOWN: Vec2 = [1.4, -6.2];
const AT_PHONE: Vec2 = [0.55, -0.6]; // gaze towards the phone in the hand

const worried = blendExpressions(expressions.concerned, expressions.sad, 0.5);

export default defineScene({
	timeline: {
		empty: 1.4,
		send: 0.6,
		read: 1.2,
		cutToPerson: 0,
		smile: 1.2,
		putDown: 1,
		rest: 0.6,
		fadeOut: 0.7,
		later: 0.6,
		laterHold: 1.4,
		laterOut: 0.6,
		fadeIn: 0.7,
		pullOut: 1,
		glance: 0.4,
		cutToChat: 0,
		noReply: 2.2,
		cutToFace: 0,
		worry: { duration: 1, delay: 0.3 },
		question: { duration: 0.6, delay: 0.2 },
		end: 1.6
	},
	draw: (ctx) => {
		const p = (phase: string) => ctx.p(phase);
		const anHourLater = p('fadeOut') >= 1;

		const chatShot = chatScreen({
			...SCREEN,
			contact: 'Friend',
			messages: [{ text: MESSAGE, from: 'me', status: anHourLater ? 'Sent 1 hour ago' : undefined, appear: ctx.p('send', 'backOut') }],
			fontSize: 22
		});

		const hand = vec.lerp(HAND_UP, HAND_DOWN, p('putDown') - p('pullOut'));
		const holding = p('putDown') < 1 || p('pullOut') > 0;
		const look = vec.lerp(AT_PHONE, [0, 0], p('putDown') - p('pullOut'));
		const mood = anHourLater ? blendExpressions(expressions.neutral, worried, p('worry')) : expressions.happy;
		const pop = ctx.p('question', 'backOut');
		const personShot = [
			stickFigure({ at: PERSON, height: 14, expression: mood, look, rightHand: hand, strokeWidth: 3.5 }),
			holding && phone({ center: vec.add(hand, [0, 0.6]), height: 1.6 }),
			pop > 0 && text({ text: '?', at: [0.9, 3.4], fontSize: 70 * pop, fontWeight: 'bold', color: colors.yellow })
		];

		const onPerson = p('cutToPerson') - p('cutToChat') + p('cutToFace') > 0;

		return [
			fadeIn(group(onPerson ? personShot : chatShot), 1 - p('fadeOut') + p('fadeIn')),
			fadeIn(text({ text: '1 hour later', at: [0, 0], fontSize: 40, color: colors.foreground }), p('later') - p('laterOut'))
		];
	}
});
