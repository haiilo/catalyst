# cat-tooltip



<!-- Auto Generated Below -->


## Overview

Tooltips display additional information when the user hovers over or
interacts with a trigger element. The tooltip can be customized with
different placements, sizes, and styles.

## Properties

| Property            | Attribute             | Description                                                                                                                                                                                            | Type                                                                                                                                                                 | Default         |
| ------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| `content`           | `content`             | The content of the tooltip.                                                                                                                                                                            | `string`                                                                                                                                                             | `''`            |
| `disabled`          | `disabled`            | Specifies that the tooltip should be disabled. A disabled tooltip is unusable, and invisible. Corresponds with the native HTML disabled attribute.                                                     | `boolean`                                                                                                                                                            | `false`         |
| `hideDelay`         | `hide-delay`          | The delay time for hiding tooltip in ms.                                                                                                                                                               | `number`                                                                                                                                                             | `0`             |
| `longTouchDuration` | `long-touch-duration` | The duration of tap to show the tooltip.                                                                                                                                                               | `number`                                                                                                                                                             | `1000`          |
| `placement`         | `placement`           | The placement of the tooltip.                                                                                                                                                                          | `"bottom" \| "bottom-end" \| "bottom-start" \| "left" \| "left-end" \| "left-start" \| "right" \| "right-end" \| "right-start" \| "top" \| "top-end" \| "top-start"` | `'top'`         |
| `round`             | `round`               | Use round tooltip edges.                                                                                                                                                                               | `boolean`                                                                                                                                                            | `false`         |
| `showDelay`         | `show-delay`          | The delay time for showing tooltip in ms.                                                                                                                                                              | `number`                                                                                                                                                             | `250`           |
| `size`              | `size`                | The size of the tooltip.                                                                                                                                                                               | `"l" \| "m" \| "s"`                                                                                                                                                  | `'m'`           |
| `trigger`           | `trigger`             | The trigger event(s) that show and hide the tooltip. - 'hover-focus': show on both mouse hover and keyboard focus (default) - 'hover': show on mouse hover only - 'focus': show on keyboard focus only | `"focus" \| "hover" \| "hover-focus"`                                                                                                                                | `'hover-focus'` |


## Slots

| Slot        | Description                                                      |
| ----------- | ---------------------------------------------------------------- |
|             | The trigger element the tooltip belongs to.                      |
| `"content"` | Rich tooltip content. Replaces the text of the content property. |


## Dependencies

### Used by

 - [cat-select](../cat-select)

### Graph
```mermaid
graph TD;
  cat-select --> cat-tooltip
  style cat-tooltip fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

Made with love in Hamburg, Germany
