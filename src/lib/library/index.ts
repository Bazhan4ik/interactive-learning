/**
 * The object library: reusable, higher-level building blocks for videos and diagrams.
 * Import from `#library`. To add an object, see `README.md` in this folder.
 *
 * Keep this list alphabetical within each category.
 */

// character
export { face } from './character/face';
export { stickFigure } from './character/stick-figure';

// cs
export { lambdaText } from './cs/lambda';
export { lambdaTrace } from './cs/lambda-trace';
export { lambdaTree } from './cs/lambda-tree';

// device
export { chatScreen } from './device/chat-screen';
export { phone } from './device/phone';

// diagram
export { box, connector, type BoxShape } from './diagram/flowchart';
export { tree, type TreeNode } from './diagram/tree';

// math
export { axes } from './math/axes';
export { complexPlane } from './math/complex-plane';
export { functionGraph } from './math/function-graph';
export { grid } from './math/grid';
export { infiniteLine } from './math/infinite-line';
export { label } from './math/label';
export { plot } from './math/plot';
export { signChart } from './math/sign-chart';
export { vector } from './math/vector';

// physics
export { block } from './physics/block';
export { battery, capacitor, resistor } from './physics/circuit';
export { spring } from './physics/spring';
export { wall } from './physics/wall';
export { wheel } from './physics/wheel';

// ui
export { picker } from './ui/picker';
export { slider } from './ui/slider';

// helpers (plain functions, not drawable objects)
export { blendExpressions, expressions, type Expression } from './character/face';
export { stickFigureJoints } from './character/stick-figure';
export { phoneScreen } from './device/phone';
export { type ChatMessage } from './device/chat-screen';
export { estimateTextWidth } from './math/label';
export { complex, type Complex } from './math/complex-plane';
export { BINDER_COLORS, CELL, lambda, type Names, type Reduction, type SExpr, type Step, type Strategy, type Term, type TermPath } from './cs/lambda';
export { lambdaTreeLayout } from './cs/lambda-tree';
export { treeLayout, type PlacedNode } from './diagram/tree';
export { signChanges, signRuns, type SignRun } from './math/function-graph';
export { plotTransform } from './math/plot';
