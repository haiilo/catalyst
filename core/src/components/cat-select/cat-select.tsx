import { autoUpdate, computePosition, flip, offset, Placement } from '@floating-ui/dom';
import { Component, Element, Event, EventEmitter, h, Host, Listen, Method, Prop, State, Watch } from '@stencil/core';
import autosizeInput from 'autosize-input';
import {
  catchError,
  debounce,
  distinctUntilChanged,
  filter,
  first,
  Observable,
  of,
  scan,
  startWith,
  Subject,
  Subscription,
  switchMap,
  takeWhile,
  tap,
  timer
} from 'rxjs';
import { coerceBoolean, coerceNumber } from '../../utils/coerce';
import { CatFormHint, ErrorMap } from '../cat-form-hint/cat-form-hint';
import { catI18nRegistry as i18n } from '../cat-i18n/cat-i18n-registry';

export interface Item {
  id: string;
}

export interface Page<T> {
  content: T[];
  last: boolean;
  totalElements?: number;
}

export interface RenderInfo {
  label: string;
  description?: string;
  /** Marks the option as disabled, preventing it from being selected or focused via keyboard navigation. */
  disabled?: boolean;
  avatar?: {
    src?: string;
    round?: boolean;
    initials?: string;
    icon?: string;
  };
}

/**
 * @property customId - Change the ID of item for the given one.
 * @property resolve - Resolves the value of the select.
 * @property retrieve - Retrieves the options of the select.
 * @property render - Renders the items of the select.
 * @property renderOptions$ - Observable that triggers re-rendering of options when emitted (doesn't support tags).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface CatSelectConnector<T extends Item = any> {
  customId?: (item: T) => string;
  resolve: (ids: string[]) => Observable<T[]>;
  retrieve: (term: string, page: number) => Observable<Page<T>>;
  render: (item: T) => RenderInfo;
  renderOptions$?: Observable<void>;
}

export interface CatSelectState {
  term: string;
  isOpen: boolean;
  isLoading: boolean;
  isFirstLoading: boolean;
  isResolving: boolean;
  options: { item: Item; render: RenderInfo }[];
  tempSelection: { item: Item; render: RenderInfo }[];
  selection: { item: Item; render: RenderInfo }[];
  activeOptionIndex: number;
  activeSelectionIndex: number;
  totalElements?: number;
}

export interface CatSelectMultipleTaggingValue {
  ids: string[];
  tags: string[];
}

export interface CatSelectTaggingValue {
  id: string;
  tag: string;
}

const INIT_STATE: CatSelectState = {
  term: '',
  isOpen: false,
  isLoading: false,
  isFirstLoading: true,
  isResolving: false,
  options: [],
  selection: [],
  tempSelection: [],
  activeOptionIndex: -1,
  activeSelectionIndex: -1
};

let nextUniqueId = 0;
let nextTagUniqueId = 0;

export type CatSelectValue = string | string[] | CatSelectTaggingValue | CatSelectMultipleTaggingValue;

/**
 * Select lets user choose one option from an options' menu.
 * Consider using select when you have 6 or more options. Select component supports any content type.
 *
 * @slot hint - Optional hint element to be displayed with the select.
 * @slot label - The slotted label. If both the label property and the label slot are present,
 * only the label slot will be displayed.
 * @part label - The native label element.
 * @part input - The native input element.
 * @part option - The text of an option, made up of its label and description. Only rendered if multiple is set.
 */
@Component({
  tag: 'cat-select',
  styleUrl: 'cat-select.scss',
  shadow: {
    delegatesFocus: true
  }
})
export class CatSelect {
  private static readonly SKELETON_COUNT = 4;
  private static readonly DROPDOWN_OFFSET = 4;
  private readonly _id = `cat-input-${nextUniqueId++}`;
  private get id() {
    return this.identifier || this._id;
  }

  private dropdown?: HTMLElement;
  private trigger?: HTMLElement;
  private input?: HTMLInputElement;
  private errorMapSrc?: ErrorMap | true;

  private subscription?: Subscription;
  private renderSubscription?: Subscription;
  private term$: Subject<string> = new Subject();
  private more$: Subject<void> = new Subject();
  private valueChangedBySelection = false;
  private cleanupFloatingUi?: () => void;
  private needsOptionsTruncationCheck = false;
  private needsInputTruncationCheck = false;
  private resizeObserver?: ResizeObserver;

  @Element() hostElement!: HTMLElement;

  @State() connector?: CatSelectConnector;

  @State() state: CatSelectState = INIT_STATE;

  @State() hasSlottedLabel = false;

  @State() hasSlottedHint = false;

  @State() errorMap?: ErrorMap | true;

  @State() truncatedOptionKeys = new Set<string>();

  @State() truncatedPillIndices = new Set<number>();

  @State() singleValueTruncated = false;

  /**
   * Whether the label need a marker to shown if the select is required or optional.
   */
  @Prop() requiredMarker?: 'none' | 'required' | 'optional' | 'none!' | 'optional!' | 'required!' = 'optional';

  /**
   * Whether the label is on top or left.
   */
  @Prop() horizontal?: boolean;

  /**
   * If the horizontal value is not provided, this fallback value is used. Can be set by form-group.
   * @internal
   */
  @Prop() fallbackHorizontal?: boolean;

  /**
   * Enable multiple selection.
   */
  @Prop() multiple = false;

  /**
   * The debounce time for the search.
   */
  @Prop() debounce = 250;

  /**
   * The placement of the select.
   */
  @Prop() placement: Placement = 'bottom-start';

  /**
   * The value of the select. <br />
   * <br />
   * The value of the select depends on whether it is allowed to choose a single item or several items. <br />
   * When only one item can be selected, the value is the id of the item, in case several items can be selected, the value is an array of ids of the selected items. <br />
   * <br />
   * In case the user can add new items to the select (tags activated), the value in the single select is an object (CatSelectTaggingValue) with the id of the item or the name of the created item,
   * in the case of multiple select, it is an object (CatSelectMultipleTaggingValue) with the array of the ids of the items selected and the array of the names of the items created
   */
  @Prop({ mutable: true }) value?: CatSelectValue;

  /**
   * Whether the select is disabled.
   */
  @Prop() disabled = false;

  /**
   * The placeholder text to display within the select.
   */
  @Prop() placeholder?: string;

  /**
   * Hint for form autofill feature.
   */
  @Prop() autoComplete = 'off';

  /**
   * Optional hint text(s) to be displayed with the select.
   */
  @Prop() hint?: string | string[];

  /**
   * A unique identifier for the input.
   */
  @Prop() identifier?: string;

  /**
   * The label for the select.
   */
  @Prop() label = '';

  /**
   * The name of the form control. Submitted with the form as part of a name/value pair.
   */
  @Prop() name?: string;

  /**
   * Visually hide the label, but still show it to assistive technologies like screen readers.
   */
  @Prop() labelHidden = false;

  /**
   * A value is required or must be checked for the form to be submittable.
   */
  @Prop() required = false;

  /**
   * Whether the select should show a clear button.
   */
  @Prop() clearable = false;

  /**
   * Whether the select should add new items.
   */
  @Prop() tags = false;

  /**
   * Optional hint text to be displayed on the new item to be added.
   */
  @Prop() tagHint?: string;

  /**
   * The text to display in the dropdown if no results are found.
   */
  @Prop() noItems?: string;

  /**
   * The validation errors for this input. Will render a hint under the input
   * with the translated error message(s) `error.${key}`. If an object is
   * passed, the keys will be used as error keys and the values translation
   * parameters.
   * If the value is `true`, the input will be marked as invalid without any
   * hints under the input.
   */
  @Prop() errors?: boolean | string[] | ErrorMap;

  /**
   * Fine-grained control over when the errors are shown. Can be `false` to
   * never show errors, `true` to show errors on blur, or a number to show
   * errors change with the given delay in milliseconds or immediately on blur.
   */
  @Prop() errorUpdate: boolean | number = 0;

  /**
   * Attributes that will be added to the native HTML input element.
   */
  @Prop() nativeAttributes?: { [key: string]: string };

  /**
   * A unique identifier for the underlying native element that is used for
   * testing purposes. The attribute is added as `data-test` attribute and acts
   * as a shorthand for `nativeAttributes={ 'data-test': 'test-Id' }`.
   */
  @Prop() testId?: string;

  @Watch('connector')
  onConnectorChanged(connector: CatSelectConnector) {
    this.reset(connector);
    this.resolve();
  }

  @Watch('value')
  onValueChanged() {
    !this.valueChangedBySelection ? this.resolve() : (this.valueChangedBySelection = false);
  }

  @Watch('errors')
  onErrorsChanged(newValue?: boolean | string[] | ErrorMap, _oldValue?: unknown, update: boolean = true) {
    if (!coerceBoolean(this.errorUpdate)) {
      this.errorMap = undefined;
    } else {
      this.errorMapSrc = Array.isArray(newValue)
        ? (newValue as string[]).reduce((acc, err) => ({ ...acc, [err]: undefined }), {})
        : newValue || undefined;
      if (update) {
        this.showErrorsIfTimeout() || this.showErrorsIfNoFocus();
      }
    }
  }

  @Watch('state')
  onStateChanged(newState: CatSelectState, oldState: CatSelectState) {
    const changed = (key: keyof CatSelectState) => newState[key] !== oldState[key];
    if (changed('isOpen')) {
      this.update();
      if (!newState.isOpen) {
        this.truncatedOptionKeys = new Set();
      }
    }
    if (changed('options') && newState.isOpen) {
      this.needsOptionsTruncationCheck = true;
    }
    if (changed('activeOptionIndex') && this.state.activeOptionIndex >= 0) {
      this.dropdown
        ?.querySelector(`#select-${this.id}-option-${this.state.activeOptionIndex}`)
        ?.scrollIntoView({ block: 'nearest' });
    }

    if (changed('selection')) {
      let newValue;
      if (!this.multiple && this.state.selection.length) {
        this.hide();
      }
      const idsSelected = this.state.selection.map(item => item.item.id);
      if (!this.tags) {
        if (this.multiple) {
          newValue = idsSelected;
        } else {
          newValue = idsSelected.length ? idsSelected[0] : '';
        }
      } else {
        const ids = idsSelected.filter(id => !id.startsWith(`select-${this.id}-tag`));
        const tags = this.state.selection
          .filter(item => item.item.id.startsWith(`select-${this.id}-tag`))
          .map(item => item.render.label);
        if (this.multiple) {
          newValue = { ids, tags };
        } else {
          newValue = { id: ids.length ? ids[0] : '', tag: tags.length ? tags[0] : '' };
        }
      }

      if (!oldState.isResolving) {
        this.valueChangedBySelection = true;
        this.value = newValue;
        this.catChange.emit(newValue);
      }
      this.showErrorsIfTimeout();
    }
  }

  /**
   * Emitted when the select dropdown is opened.
   */
  @Event() catOpen!: EventEmitter<FocusEvent>;

  /**
   * Emitted when the select dropdown is closed.
   */
  @Event() catClose!: EventEmitter<FocusEvent>;

  /**
   * Emitted when the value is changed.
   */
  @Event() catChange!: EventEmitter<CatSelectValue>;

  /**
   * Emitted when the select loses the focus.
   */
  @Event() catBlur!: EventEmitter<FocusEvent>;

  componentDidRender(): void {
    if (this.needsOptionsTruncationCheck) {
      this.needsOptionsTruncationCheck = false;
      requestAnimationFrame(() => this.checkOptionsTruncation());
    }
    if (this.needsInputTruncationCheck) {
      this.needsInputTruncationCheck = false;
      requestAnimationFrame(() => this.checkInputTruncation());
    }
  }

  componentDidLoad(): void {
    if (this.input) {
      autosizeInput(this.input, { minWidth: true });
    }
    requestAnimationFrame(() => this.checkInputTruncation());
    this.resizeObserver = new ResizeObserver(() => {
      this.checkInputTruncation();
      if (this.state.isOpen) {
        this.checkOptionsTruncation();
      }
    });
    this.resizeObserver.observe(this.hostElement);
  }

  componentWillLoad(): void {
    this.onErrorsChanged(this.errors, undefined, false);
  }

  componentWillRender(): void {
    this.hasSlottedLabel = !!this.hostElement.querySelector('[slot="label"]');
    this.hasSlottedHint = !!this.hostElement.querySelector('[slot="hint"]');
  }

  disconnectedCallback(): void {
    this.resizeObserver?.disconnect();
  }

  @Listen('blur')
  onBlur(event: FocusEvent): void {
    if (!this.multiple && this.state.activeOptionIndex >= 0) {
      if (this.tags && this.state.options[this.state.activeOptionIndex].item.id === `select-${this.id}-option-tag`) {
        this.createTag(this.state.term);
      } else {
        this.select(this.state.options[this.state.activeOptionIndex]);
      }
    }
    this.hide();
    // Conditionally remove selection if the option was not manually selected through click or enter key press
    if (!this.multiple && (!this.tags || !this.state.selection?.length)) {
      if (this.state.tempSelection?.length) {
        this.patchState({
          activeSelectionIndex: -1,
          selection: this.state.tempSelection,
          tempSelection: [],
          options: [],
          term: this.state.tempSelection[0].render.label
        });
      } else if (!this.state.selection?.length) {
        this.patchState({
          activeSelectionIndex: -1,
          selection: [],
          tempSelection: [],
          options: [],
          term: ''
        });
      }
    } else {
      this.patchState({ activeSelectionIndex: -1 });
    }

    this.catBlur.emit(event);
    if (coerceBoolean(this.errorUpdate)) {
      this.showErrors();
    }
  }

  @Listen('keydown')
  onKeyDown(event: KeyboardEvent): void {
    const isInputFocused = this.hostElement.shadowRoot?.activeElement === this.input;

    if (['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
      this.onArrowKeyDown(event);
    } else if (['Enter', ' '].includes(event.key) && isInputFocused) {
      if (
        this.tags &&
        this.state.activeOptionIndex === 0 &&
        this.state.options[0].item.id === `select-${this.id}-option-tag`
      ) {
        event.preventDefault();
        if (this.multiple) {
          this.toggleTag(this.state.options[0]);
        } else {
          this.createTag(this.state.options[0].render.label);
        }
      } else if (this.state.activeOptionIndex >= 0) {
        event.preventDefault();
        if (this.multiple) {
          this.toggle(this.state.options[this.state.activeOptionIndex]);
        } else {
          this.select(this.state.options[this.state.activeOptionIndex]);
        }
      } else if (this.tags && event.key === 'Enter' && this.state.activeOptionIndex < 0) {
        this.createTag(this.state.term);
      }
    } else if (event.key === 'Escape') {
      if (this.hide()) {
        event.stopPropagation();
      }
    } else if (event.key === 'Backspace' || event.key === 'Delete') {
      this.input?.focus();
      if (!this.multiple || !this.state.term || (this.input?.selectionStart === 0 && event.key === 'Backspace')) {
        if (this.state.activeSelectionIndex >= 0) {
          this.deselect(this.state.selection[this.state.activeSelectionIndex].item.id);
        } else if (this.state.selection.length) {
          const selectionClone = [...this.state.selection];
          selectionClone.pop();
          this.patchState({
            selection: selectionClone,
            tempSelection: this.state.term ? [...this.state.selection] : []
          });
        }
      }
    } else if (event.key === 'Tab') {
      this.trigger?.setAttribute('tabindex', '-1');
      if (this.multiple) {
        this.patchState({ activeSelectionIndex: -1, activeOptionIndex: -1 });
      } else if (this.state.activeOptionIndex >= 0) {
        if (this.tags && this.state.options[this.state.activeOptionIndex].item.id === `select-${this.id}-option-tag`) {
          this.createTag(this.state.term);
        } else {
          this.select(this.state.options[this.state.activeOptionIndex]);
        }
      }
    } else if (event.key.length === 1) {
      this.input?.focus();
    }
  }

  @Listen('keyup')
  onKeyUp(event: KeyboardEvent): void {
    if (event.key === 'Tab' && !event.shiftKey) {
      this.hostElement.shadowRoot?.activeElement === this.trigger && this.input?.focus();
      if (this.hostElement.shadowRoot?.activeElement === this.input) {
        this.show();
      }
    } else if (event.key === 'Tab' && event.shiftKey) {
      const clearButton = this.trigger?.querySelector(`#select-clear-btn-${this.id}`);

      if (clearButton) {
        this.hostElement.shadowRoot?.activeElement === clearButton && this.show();
      } else {
        this.show();
      }
    }
  }

  /**
   * Programmatically move focus to the input. Use this method instead of
   * `input.focus()`.
   *
   * @param options An optional object providing options to control aspects of
   * the focusing process.
   */
  @Method()
  async doFocus(options?: FocusOptions): Promise<void> {
    this.input?.focus(options);
  }

  /**
   * Programmatically remove focus from the input. Use this method instead of
   * `input.blur()`.
   */
  @Method()
  async doBlur(): Promise<void> {
    this.input?.blur();
  }

  /**
   * Clear the input.
   */
  @Method()
  async clear(): Promise<void> {
    this.clearInput();
  }

  /**
   * Connect the functions of the select
   *
   * @param connector - The {@link CatSelectConnector} of the select.
   */
  @Method()
  async connect(connector: CatSelectConnector): Promise<void> {
    this.connector = connector;
    let number$: Observable<number>;
    this.subscription?.unsubscribe();
    this.subscription = this.term$
      .asObservable()
      .pipe(
        debounce(term => (term ? timer(this.debounce) : of(0))),
        distinctUntilChanged(),
        tap(
          () =>
            (number$ = this.more$.pipe(
              filter(() => !this.state.isLoading),
              scan(n => n + 1, 0),
              startWith(0)
            ))
        ),
        switchMap(term =>
          number$.pipe(
            tap(() => this.patchState({ isLoading: true })),
            switchMap(number => connector.retrieve(term, number)),
            tap(page =>
              this.patchState({ isLoading: false, totalElements: page.totalElements, isFirstLoading: false })
            ),
            takeWhile(page => !page.last, true),
            scan((items, page) => [...items, ...page.content], [] as Item[])
          )
        )
      )
      .subscribe(items => {
        const options = this.toSelectItems(connector, items);

        if (
          this.tags &&
          this.state.term.trim().length &&
          !options.find(value1 => value1.render.label.toLowerCase() === this.state.term.toLowerCase())
        ) {
          let label;
          if (this.isTagSelected(this.state.term)) {
            label = this.state.selection.find(item => item.render.label.toLowerCase() === this.state.term.toLowerCase())
              ?.render.label;
          }
          options.unshift({
            item: { id: `select-${this.id}-option-tag` },
            render: { label: label ? label : this.state.term }
          });
        }
        this.patchState({
          options
        });
      });

    this.renderSubscription?.unsubscribe();
    if (connector.renderOptions$) {
      this.renderSubscription = connector.renderOptions$.subscribe(() => {
        this.rerenderOptions();
      });
    }
  }

  render() {
    this.hostElement.tabIndex = Number(this.hostElement.getAttribute('tabindex')) || 0;
    return (
      <Host>
        <div
          class={{
            'select-field': true,
            'select-horizontal': this.horizontal ?? this.fallbackHorizontal ?? false,
            'select-multiple': this.multiple
          }}
        >
          <div class={{ 'label-container': true, hidden: this.labelHidden }}>
            {(this.hasSlottedLabel || this.label) && (
              <label htmlFor={`select-${this.id}-input`} part="label">
                <span class="label-wrapper">
                  {(this.hasSlottedLabel && <slot name="label"></slot>) || this.label}
                  <div class="label-metadata">
                    {!this.required && (this.requiredMarker ?? 'optional').startsWith('optional') && (
                      <span class="label-optional" aria-hidden="true">
                        ({i18n.t('input.optional')})
                      </span>
                    )}
                    {this.required && this.requiredMarker?.startsWith('required') && (
                      <span class="label-optional" aria-hidden="true">
                        ({i18n.t('input.required')})
                      </span>
                    )}
                  </div>
                </span>
              </label>
            )}
          </div>

          <div class="select-container">
            <div
              class={{ 'select-wrapper': true, 'select-disabled': this.disabled, 'select-invalid': this.invalid }}
              ref={el => (this.trigger = el)}
              id={this.id}
              role="combobox"
              aria-expanded={this.state.isOpen || this.isPillboxActive()}
              aria-controls={this.isPillboxActive() ? `select-pillbox-${this.id}` : `select-listbox-${this.id}`}
              aria-required={this.required ? 'true' : false}
              aria-activedescendant={this.activeDescendant}
              onClick={e => this.onClick(e)}
            >
              <div class="select-wrapper-inner">
                {this.multiple && this.state.selection.length ? (
                  <div
                    id={`select-pillbox-${this.id}`}
                    role="listbox"
                    aria-orientation="horizontal"
                    class="select-pills"
                  >
                    {this.state.selection.map((item, i) => (
                      <cat-tooltip content={this.truncatedPillIndices.has(i) ? item.render.label : ''} placement="top">
                        <span
                          class={{
                            pill: true,
                            'select-no-open': true,
                            'select-option-active': this.state.activeSelectionIndex === i
                          }}
                          role="option"
                          aria-selected="true"
                          id={`select-${this.id}-selection-${i}`}
                        >
                          {item.render.avatar ? (
                            <cat-avatar
                              label={item.render.label}
                              round={item.render.avatar.round}
                              src={item.render.avatar.src}
                              icon={item.render.avatar.icon}
                              initials={item.render.avatar.initials ?? ''}
                            ></cat-avatar>
                          ) : null}
                          <span data-pill-index={i}>{item.render.label}</span>
                          {!this.disabled && (
                            <cat-button
                              size="xs"
                              variant="text"
                              icon="$cat:select-clear"
                              iconOnly
                              a11yLabel={i18n.t('select.deselect')}
                              onClick={() => this.deselect(item.item.id)}
                              tabIndex={-1}
                              data-dropdown-no-close
                            ></cat-button>
                          )}
                        </span>
                      </cat-tooltip>
                    ))}
                  </div>
                ) : this.state.selection.length && this.state.selection[0].render.avatar ? (
                  <cat-avatar
                    label={this.state.selection[0].render.label}
                    round={this.state.selection[0].render.avatar.round}
                    src={this.state.selection[0].render.avatar.src}
                    icon={this.state.selection[0].render.avatar.icon}
                    initials={this.state.selection[0].render.avatar.initials ?? ''}
                  ></cat-avatar>
                ) : null}
                <cat-tooltip
                  trigger="hover"
                  content={
                    !this.multiple && this.state.selection.length && this.singleValueTruncated
                      ? this.state.selection[0].render.label
                      : ''
                  }
                  placement="top"
                >
                  <input
                    data-test={this.testId}
                    {...this.nativeAttributes}
                    part="input"
                    id={`select-${this.id}-input`}
                    class="select-input"
                    role="combobox"
                    ref={el => (this.input = el)}
                    autocomplete={this.autoComplete}
                    data-1p-ignore={this.autoComplete === 'off' ? '' : undefined}
                    aria-controls={this.isPillboxActive() ? `select-pillbox-${this.id}` : `select-listbox-${this.id}`}
                    aria-activedescendant={this.activeDescendant}
                    aria-invalid={this.invalid ? 'true' : undefined}
                    aria-describedby={this.hasHint ? this.id + '-hint' : undefined}
                    aria-autocomplete="list"
                    onInput={this.onInput.bind(this)}
                    value={!this.multiple ? this.state.term : undefined}
                    placeholder={this.placeholder}
                    disabled={this.disabled || this.state.isResolving}
                  ></input>
                </cat-tooltip>
              </div>
              {this.state.isResolving && <cat-spinner></cat-spinner>}
              {this.invalid && (
                <cat-icon icon="$cat:input-error" class="icon-suffix cat-text-danger" size="l"></cat-icon>
              )}
              {(this.state.selection.length || this.state.term.length) &&
              !this.disabled &&
              !this.state.isResolving &&
              this.clearable ? (
                <cat-button
                  id={`select-clear-btn-${this.id}`}
                  iconOnly
                  icon="$cat:input-close"
                  variant="text"
                  size="s"
                  a11yLabel={i18n.t('input.clear')}
                  onCatClick={() => this.clearInput()}
                  data-dropdown-no-close
                ></cat-button>
              ) : null}
              {!this.state.isResolving && (
                <cat-button
                  iconOnly
                  icon="$cat:select-open"
                  class={{ 'select-btn': true, 'select-btn-open': this.state.isOpen }}
                  variant="text"
                  size="s"
                  a11yLabel={this.state.isOpen ? i18n.t('select.close') : i18n.t('select.open')}
                  aria-controls={`select-listbox-${this.id}`}
                  aria-expanded={this.state.isOpen}
                  tabIndex={-1}
                  disabled={this.disabled || this.state.isResolving}
                  data-dropdown-no-close
                ></cat-button>
              )}
            </div>
            {this.hasHint && (
              <CatFormHint
                id={this.id}
                hint={this.hint}
                slottedHint={this.hasSlottedHint && <slot name="hint"></slot>}
                errorMap={this.errorMap}
              />
            )}
          </div>
        </div>

        <div
          class="select-dropdown"
          ref={el => (this.dropdown = el)}
          style={{ display: this.state.isOpen ? 'block' : undefined }}
        >
          {this.state.isOpen && (
            <cat-scrollable
              class="select-options-wrapper"
              scrolledBuffer={56}
              noOverflowX
              noOverscroll
              noScrolledInit
              onScrolledBottom={() => this.more$.next()}
            >
              <ul
                class="select-options"
                role="listbox"
                aria-multiselectable={this.multiple}
                aria-setsize={this.state.totalElements}
                id={`select-listbox-${this.id}`}
              >
                {this.optionsList}
                {this.state.isFirstLoading
                  ? Array.from(Array(CatSelect.SKELETON_COUNT)).map(() => (
                      <li class="select-option-loading">
                        <cat-skeleton variant="body" lines={1}></cat-skeleton>
                        <cat-skeleton variant="body" lines={1}></cat-skeleton>
                      </li>
                    ))
                  : !this.state.options.length &&
                    !this.tags && (
                      <li class="select-option-empty">{this.noItems ? this.noItems : i18n.t('select.empty')}</li>
                    )}
              </ul>
            </cat-scrollable>
          )}
        </div>
      </Host>
    );
  }

  private get hasHint() {
    return !!this.hint || !!this.hasSlottedHint || this.invalid;
  }

  private get invalid() {
    return this.errorMap === true || !!Object.keys(this.errorMap || {}).length;
  }

  private get optionsList() {
    return this.state.options.map((item, i) => {
      const isTagOption = this.tags && item.item.id === `select-${this.id}-option-tag`;
      const isOptionDisabled = !!item.render.disabled;

      const isOptionSelected = this.isSelected(item.item.id) || (this.tags && this.isTagSelected(item.render.label));

      const getLabel = () => {
        if (isTagOption) {
          return item.render.label + this.tagTextHelp;
        }
        return item.render.label;
      };

      // key in <li> element is a stencil dom directive, it prevents stale checked state when options reload
      return (
        <li
          role="option"
          class={{ 'select-option': true, 'select-option-disabled': isOptionDisabled }}
          id={`select-${this.id}-option-${i}`}
          aria-selected={isOptionSelected ? 'true' : 'false'}
          aria-disabled={isOptionDisabled ? 'true' : undefined}
          key={item.item.id}
        >
          {this.multiple ? (
            <cat-checkbox
              class={{ 'select-option-active': this.state.activeOptionIndex === i }}
              checked={isOptionSelected}
              disabled={isOptionDisabled}
              tabIndex={-1}
              labelLeft
              onFocus={() => this.input?.focus()}
              onCatChange={e => {
                !isTagOption ? this.toggle(item) : this.toggleTag(item);
                e.stopPropagation();
              }}
            >
              <span slot="label" class="select-option-inner">
                {item.render.avatar ? (
                  <cat-avatar
                    label={item.render.label}
                    round={item.render.avatar.round}
                    src={item.render.avatar.src}
                    icon={item.render.avatar.icon}
                    initials={item.render.avatar.initials ?? ''}
                  ></cat-avatar>
                ) : null}
                <span class="select-option-text" part="option">
                  <cat-tooltip content={this.truncatedOptionKeys.has(item.item.id) ? getLabel() : ''} placement="top">
                    <span class="select-option-label" data-option-key={item.item.id}>
                      {getLabel()}
                    </span>
                  </cat-tooltip>
                  <span class="select-option-description">{item.render.description}</span>
                </span>
              </span>
            </cat-checkbox>
          ) : (
            <div
              class={{
                'select-option-inner': true,
                'select-option-single': true,
                'select-option-active': this.state.activeOptionIndex === i
              }}
              onFocus={() => this.input?.focus()}
              onClick={() => {
                if (isOptionDisabled) {
                  return;
                }
                isTagOption ? this.createTag(item.render.label) : this.select(item);
              }}
              tabIndex={-1}
            >
              {item.render.avatar ? (
                <cat-avatar
                  label={item.render.label}
                  round={item.render.avatar.round}
                  src={item.render.avatar.src}
                  icon={item.render.avatar.icon}
                  initials={item.render.avatar.initials ?? ''}
                ></cat-avatar>
              ) : null}
              <span class="select-option-text">
                <cat-tooltip content={this.truncatedOptionKeys.has(item.item.id) ? getLabel() : ''} placement="top">
                  <span class="select-option-label" data-option-key={item.item.id}>
                    {getLabel()}
                  </span>
                </cat-tooltip>
                <span class="select-option-description">{item.render.description}</span>
              </span>
            </div>
          )}
        </li>
      );
    });
  }

  private resolve() {
    const connector = this.connector;
    if (!connector) {
      return;
    }
    this.patchState({ isResolving: true });

    const ids = this.initIds();
    let tags: string[];

    if (this.tags) {
      tags = this.initTags();
    }

    const data$ = ids.length ? connector.resolve(ids).pipe(first()) : of([]);
    data$.pipe(catchError(() => of([]))).subscribe(items => {
      const selection = this.toSelectItems(connector, items);
      if (this.tags) {
        tags
          .filter(tag => !this.isTagSelected(tag, selection))
          .forEach((tag, index) => {
            const item = { id: `select-${this.id}-tag-${index}`, name: tag };
            selection.push({ item, render: { label: item.name } });
          });
      }
      const term = !this.multiple && selection.length ? selection[0].render.label : '';
      this.patchState({ isResolving: false, selection, term, activeOptionIndex: -1 });
      this.term$.next(term);
      this.input && (this.input.value = term);
      this.needsInputTruncationCheck = true;
    });
  }

  private toSelectItems(connector: CatSelectConnector, items: Item[]) {
    return items.map(item => ({
      item: { ...item, id: connector.customId ? connector.customId(item) : item.id },
      render: connector.render(item)
    }));
  }

  private show() {
    if (!this.state.isOpen && this.connector) {
      if (this.trigger && this.dropdown) {
        this.cleanupFloatingUi = autoUpdate(this.trigger, this.dropdown, () => this.update());
      }
      // reconnect to reset the connection, i.e. the pagination
      this.connect(this.connector);
      this.patchState({ isOpen: true, isFirstLoading: true, options: [] });
      this.catOpen.emit();
      this.term$.next('');
      this.input?.classList.remove('select-input-transparent-caret');
    }
  }

  private hide() {
    if (this.state.isOpen) {
      this.patchState({ isOpen: false, activeOptionIndex: -1 });
      this.cleanupFloatingUi?.();
      this.cleanupFloatingUi = undefined;
      this.catClose.emit();
      return true;
    }
    return false;
  }

  private search(term: string) {
    this.patchState({ term, activeOptionIndex: -1, activeSelectionIndex: -1 });
    this.term$.next(term);
  }

  private isSelected(id: string) {
    return this.state.selection.findIndex(s => s.item.id === id) >= 0;
  }

  private select(item: { item: Item; render: RenderInfo }) {
    if (item.render.disabled) {
      return;
    }
    if (!this.isSelected(item.item.id)) {
      let newSelection;
      if (this.multiple) {
        newSelection = [...this.state.selection, item];
      } else {
        newSelection = [item];
        this.patchState({ term: item.render.label, activeOptionIndex: -1, activeSelectionIndex: -1 });
      }
      this.patchState({ selection: newSelection, tempSelection: [] });

      if (this.multiple && this.state.term.trim() && this.input) {
        this.patchState({ term: '', activeOptionIndex: -1 });
        this.term$.next('');
        this.input.value = '';
      }
    }
    this.setTransparentCaret();
    this.needsInputTruncationCheck = true;
  }

  private deselect(id: string) {
    if (this.isSelected(id)) {
      this.patchState({
        selection: this.state.selection.filter(item => item.item.id !== id),
        activeSelectionIndex: -1
      });
    }
    this.needsInputTruncationCheck = true;
  }

  private rerenderOptions() {
    const optionItems = this.state.options.map(o => o.item);
    const updatedOptions = this.toSelectItems(this.connector!, optionItems);

    this.patchState({ options: updatedOptions });
  }

  private toggle(item: { item: Item; render: RenderInfo }) {
    if (item.render.disabled) {
      return;
    }
    this.isSelected(item.item.id)
      ? this.deselect(item.item.id)
      : this.tags && this.isTagSelected(item.render.label)
        ? this.removeTag(item.render.label)
        : this.select(item);
  }

  private clearInput() {
    if (this.input && this.state.term) {
      this.patchState({ selection: [], term: '', activeOptionIndex: -1, tempSelection: [] });
      this.term$.next('');
      this.input.value = '';
    } else {
      this.patchState({ selection: [], tempSelection: [] });
    }
  }

  private reset(connector?: CatSelectConnector) {
    this.connector = connector ?? this.connector;
    this.subscription?.unsubscribe();
    this.subscription = undefined;
    this.renderSubscription?.unsubscribe();
    this.renderSubscription = undefined;
    this.state = INIT_STATE;
  }

  private onClick(event: MouseEvent) {
    if (this.disabled) {
      return;
    }
    const elem = event.target as Element;
    this.trigger?.setAttribute('tabindex', '0');
    this.input?.focus();
    if (
      elem === this.trigger ||
      elem === this.input ||
      elem.classList.contains('select-btn') ||
      elem.nodeName === 'SPAN'
    ) {
      this.state.isOpen ? this.hide() : this.show();
    }
  }

  private onInput() {
    this.search(this.input?.value.trim() || '');
    if (!this.multiple) {
      if (this.state.selection.length) {
        const selectionClone = [...this.state.selection];
        selectionClone.pop();
        this.patchState({ selection: selectionClone, tempSelection: [...this.state.selection] });
      }
      if (!this.required && !this.input?.value.trim()) {
        this.patchState({ tempSelection: [] });
      }
    }
    this.show();
  }

  private update() {
    if (this.trigger && this.dropdown) {
      computePosition(this.trigger, this.dropdown, {
        strategy: 'fixed',
        placement: this.placement,
        middleware: [offset(CatSelect.DROPDOWN_OFFSET), flip()]
      }).then(({ x, y, placement }) => {
        if (this.dropdown) {
          this.dropdown.dataset.placement = placement;
          Object.assign(this.dropdown.style, {
            width: `${this.trigger?.clientWidth}px`,
            left: `${x}px`,
            top: `${y}px`
          });
        }
      });
    }
  }

  private patchState(update: Partial<CatSelectState>) {
    this.state = { ...this.state, ...update };
  }

  private checkOptionsTruncation(): void {
    const keys = new Set<string>();
    this.dropdown?.querySelectorAll<HTMLElement>('.select-option-label[data-option-key]').forEach(el => {
      if (el.scrollHeight > el.clientHeight) {
        keys.add(el.dataset.optionKey!);
      }
    });
    this.truncatedOptionKeys = keys;
  }

  private checkInputTruncation(): void {
    const indices = new Set<number>();
    this.trigger?.querySelectorAll<HTMLElement>('span[data-pill-index]').forEach(el => {
      if (el.scrollWidth > el.clientWidth) {
        indices.add(Number(el.dataset.pillIndex));
      }
    });
    this.truncatedPillIndices = indices;
    if (!this.multiple && this.input) {
      this.singleValueTruncated = this.input.scrollWidth > this.input.clientWidth;
    }
  }

  private isPillboxActive() {
    return this.state.activeSelectionIndex >= 0;
  }

  private get activeDescendant() {
    let activeDescendant = undefined;
    if (this.state.activeOptionIndex >= 0) {
      activeDescendant = `select-${this.id}-option-${this.state.activeOptionIndex}`;
    } else if (this.state.activeSelectionIndex >= 0) {
      activeDescendant = `select-${this.id}-selection-${this.state.activeSelectionIndex}`;
    }
    return activeDescendant;
  }

  private onArrowKeyDown(event: KeyboardEvent) {
    let preventDefault = false;
    this.input?.focus();

    switch (event.key) {
      case 'ArrowDown': {
        preventDefault = true;
        if (this.state.isOpen) {
          const nextIndex = this.findEnabledOptionIndex(1);
          if (nextIndex < this.state.options.length) {
            this.patchState({ activeOptionIndex: nextIndex, activeSelectionIndex: -1 });
          }
        } else {
          this.show();
        }
        break;
      }
      case 'ArrowUp': {
        preventDefault = true;
        if (this.state.activeOptionIndex >= 0) {
          const prevIndex = Math.max(this.findEnabledOptionIndex(-1), -1);
          this.patchState({ activeOptionIndex: prevIndex, activeSelectionIndex: -1 });
        } else {
          this.hide();
        }
        break;
      }
      case 'ArrowLeft':
        if (this.input?.selectionStart === 0) {
          preventDefault = true;
          let index;
          this.state.activeSelectionIndex > 0
            ? (index = Math.max(this.state.activeSelectionIndex - 1, -1))
            : (index = this.state.selection.length - 1);
          this.patchState({ activeSelectionIndex: index, activeOptionIndex: -1 });
        }
        break;
      case 'ArrowRight':
        if (this.state.activeSelectionIndex >= 0) {
          preventDefault = true;
          let index = -1;
          if (this.state.activeSelectionIndex < this.state.selection.length - 1) {
            index = Math.min(this.state.activeSelectionIndex + 1, this.state.selection.length - 1);
          } else if (!this.state.term) {
            index = 0;
          }
          this.patchState({ activeSelectionIndex: index, activeOptionIndex: -1 });
        }
    }

    if (preventDefault) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  /**
   * Finds the next option index relative to `activeOptionIndex`, moving in `direction`, that is not disabled.
   * Returns an out-of-bounds index (< 0 or >= options.length) if no enabled option is found.
   */
  private findEnabledOptionIndex(direction: 1 | -1): number {
    const options = this.state.options;
    let index = this.state.activeOptionIndex + direction;
    while (index >= 0 && index < options.length && options[index].render.disabled) {
      index += direction;
    }
    return index;
  }

  private get tagTextHelp() {
    return this.tagHint && !this.isTagSelected(this.state.term) ? ' (' + this.tagHint + ')' : '';
  }

  private isTagSelected(term: string, selection: { item: Item; render: RenderInfo }[] = this.state.selection) {
    return selection.findIndex(item => item.render.label.toLowerCase() === term.toLowerCase()) >= 0;
  }

  private createTag(term: string) {
    if (term.trim().length && !this.isTagSelected(term)) {
      const value = this.value as CatSelectMultipleTaggingValue;
      const tags = value?.tags;
      const tag = { id: `select-${this.id}-tag-${tags?.length ? tags?.length + nextTagUniqueId++ : 0}`, name: term };
      this.select({ item: tag, render: { label: tag.name } });
    }
    this.setTransparentCaret();
  }

  private removeTag(label: string) {
    if (this.isTagSelected(label)) {
      const item = this.state.selection.find(item => item.render.label.toLowerCase() === label.toLowerCase());
      item && this.deselect(item.item.id);
    }
  }

  private toggleTag(item: { item: Item; render: RenderInfo }) {
    this.isTagSelected(item.render.label) ? this.removeTag(item.render.label) : this.createTag(item.render.label);
  }

  private initIds() {
    let ids: string[] = [];
    if (this.value) {
      if (!this.tags) {
        if (this.multiple) {
          ids = this.value as string[];
        } else {
          ids = [this.value as string];
        }
      } else {
        if (this.multiple) {
          const value = this.value as CatSelectMultipleTaggingValue;
          ids = value.ids ? value.ids : [];
        } else {
          const value = this.value as CatSelectTaggingValue;
          ids = value.id ? [value.id] : [];
        }
      }
    }
    return ids;
  }

  private initTags() {
    let tags: string[] = [];
    if (this.value) {
      if (this.multiple) {
        const value = this.value as CatSelectMultipleTaggingValue;
        tags = value.tags ? value.tags : [];
      } else {
        const value = this.value as CatSelectTaggingValue;
        tags = value.tag ? [value.tag] : [];
      }
    }
    return tags;
  }

  private setTransparentCaret() {
    if (!this.multiple) {
      this.hide();
      this.input?.classList.add('select-input-transparent-caret');
    }
  }

  private showErrors() {
    this.errorMap = this.errorMapSrc;
  }

  private errorUpdateTimeoutId?: number;
  private showErrorsIfTimeout() {
    const errorUpdate = coerceNumber(this.errorUpdate, null);
    if (errorUpdate !== null) {
      typeof this.errorUpdateTimeoutId === 'number' && window.clearTimeout(this.errorUpdateTimeoutId);
      this.errorUpdateTimeoutId = window.setTimeout(() => this.showErrors(), errorUpdate);
      return true;
    }
    return false;
  }

  private showErrorsIfNoFocus() {
    const hasFocus = document.activeElement === this.hostElement || document.activeElement === this.input;
    if (!hasFocus) {
      this.showErrors();
    }
  }
}
