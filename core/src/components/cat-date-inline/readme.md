# cat-date-inline

## Per-day variants

`dayVariants` maps local `YYYY-MM-DD` dates to `CatDateDayVariant`: `primary`,
`secondary`, `info`, `success`, `warning`, or `danger`. Pass an object, not a
single variant string or an HTML attribute. Selected dates and today keep their
usual styling; disabled dates remain disabled.

```ts
const picker = document.querySelector('cat-date-inline');
picker.dayVariants = { '2026-10-20': 'warning', '2026-10-21': 'danger' };
```

In Angular, pass the object through a property binding:

```html
<cat-date-inline [dayVariants]="dayVariants" (catDateViewChange)="onViewChange($event)"></cat-date-inline>
```

`catDateViewChange` reports `{ from, to }` as inclusive local ISO dates for the
visible grid, including days from adjacent months. Consumers decide what to
fetch and which variants to assign.

<!-- Auto Generated Below -->


## Overview

An inline date picker component to select a date.

## Properties

| Property              | Attribute         | Description                                                                                                            | Type                                                                                       | Default      |
| --------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------ |
| `a11yLabel`           | `a11y-label`      | Adds accessible label for the datepicker. The label will be read by assistive technology upon focusing the datepicker. | `string \| undefined`                                                                      | `undefined`  |
| `dayNativeAttributes` | --                | Attributes for native day buttons, keyed by local ISO date (YYYY-MM-DD).                                               | `undefined \| { [date: string]: { [key: string]: string; }; }`                             | `undefined`  |
| `dayVariants`         | --                | Maps local ISO dates (YYYY-MM-DD) to semantic theme variants, e.g. `{ '2026-10-20': 'danger' }`.                       | `undefined \| { [date: string]: CatDateDayVariant; }`                                      | `undefined`  |
| `hint`                | `hint`            | Shows an arrow keys navigation hint.                                                                                   | `boolean`                                                                                  | `false`      |
| `identifier`          | `identifier`      | A unique identifier for the input.                                                                                     | `string \| undefined`                                                                      | `undefined`  |
| `label`               | `label`           | The label for the input.                                                                                               | `string`                                                                                   | `''`         |
| `labelHidden`         | `label-hidden`    | Visually hide the label, but still show it to assistive technologies like screen readers.                              | `boolean`                                                                                  | `false`      |
| `max`                 | `max`             | A maximum value for the date, given in local ISO 8601 date format YYYY-MM-DD.                                          | `string \| undefined`                                                                      | `undefined`  |
| `min`                 | `min`             | A minimum value for the date, given in local ISO 8601 date format YYYY-MM-DD.                                          | `string \| undefined`                                                                      | `undefined`  |
| `noClear`             | `no-clear`        | Hides the clear button.                                                                                                | `boolean`                                                                                  | `false`      |
| `noToday`             | `no-today`        | Hides the today button.                                                                                                | `boolean`                                                                                  | `false`      |
| `range`               | `range`           | Allow the selection of a range of dates, i.e. start and end date.                                                      | `boolean`                                                                                  | `false`      |
| `required`            | `required`        | A value is required or must be check for the form to be submittable.                                                   | `boolean`                                                                                  | `false`      |
| `requiredMarker`      | `required-marker` | Whether the label need a marker to shown if the input is required or optional.                                         | `"none!" \| "none" \| "optional!" \| "optional" \| "required!" \| "required" \| undefined` | `'optional'` |
| `value`               | `value`           | The value of the control, given in local ISO 8601 date format YYYY-MM-DD.                                              | `string \| undefined`                                                                      | `undefined`  |
| `weeks`               | `weeks`           | Show week numbers.                                                                                                     | `boolean`                                                                                  | `false`      |


## Events

| Event               | Description                                                                        | Type                            |
| ------------------- | ---------------------------------------------------------------------------------- | ------------------------------- |
| `catChange`         | Emitted when the value is changed.                                                 | `CustomEvent<string>`           |
| `catDateViewChange` | Emitted with the visible inclusive calendar range and whenever that range changes. | `CustomEvent<CatDateViewRange>` |


## Methods

### `clear() => Promise<void>`

Clear the picker.

#### Returns

Type: `Promise<void>`



### `doFocus(options?: FocusOptions) => Promise<void>`

Programmatically move focus to the inline datepicker, i,e, the first
focusable date.

#### Parameters

| Name      | Type                        | Description                                                                      |
| --------- | --------------------------- | -------------------------------------------------------------------------------- |
| `options` | `FocusOptions \| undefined` | An optional object providing options to control aspects of the focusing process. |

#### Returns

Type: `Promise<void>`



### `resetView() => Promise<void>`

Resets the view of the picker.

#### Returns

Type: `Promise<void>`



### `select(date: Date | null) => Promise<void>`

Select a date in the picker.

#### Parameters

| Name   | Type           | Description         |
| ------ | -------------- | ------------------- |
| `date` | `Date \| null` | The date to select. |

#### Returns

Type: `Promise<void>`




## Slots

| Slot      | Description                                                                                                          |
| --------- | -------------------------------------------------------------------------------------------------------------------- |
| `"label"` | The slotted label. If both the label property and the label slot are present, only the label slot will be displayed. |


## Shadow Parts

| Part      | Description               |
| --------- | ------------------------- |
| `"label"` | The native label element. |


## CSS Custom Properties

| Name                                  | Description                                   |
| ------------------------------------- | --------------------------------------------- |
| `--cat-date-day-danger-background`    | Background color for danger date variants.    |
| `--cat-date-day-danger-border-color`  | Border color for danger date variants.        |
| `--cat-date-day-info-background`      | Background color for info date variants.      |
| `--cat-date-day-primary-background`   | Background color for primary date variants.   |
| `--cat-date-day-secondary-background` | Background color for secondary date variants. |
| `--cat-date-day-success-background`   | Background color for success date variants.   |
| `--cat-date-day-warning-background`   | Background color for warning date variants.   |


## Dependencies

### Used by

 - [cat-date](../cat-date)

### Depends on

- [cat-button](../cat-button)

### Graph
```mermaid
graph TD;
  cat-date-inline --> cat-button
  cat-button --> cat-icon
  cat-button --> cat-spinner
  cat-date --> cat-date-inline
  style cat-date-inline fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

Made with love in Hamburg, Germany
