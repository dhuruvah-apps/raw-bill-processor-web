import { Component, effect, inject, input, output } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoDirective } from '@jsverse/transloco';

import { PERIOD_PATTERN } from './period-helpers';

/** The period a page is for, as MM-YYYY. Empty means the starting period in Settings. */
@Component({
  selector: 'app-period-form',
  imports: [ReactiveFormsModule, TranslocoDirective, MatButtonModule, MatFormFieldModule, MatInputModule],
  templateUrl: './period-form.html',
  styleUrl: './period-form.scss',
})
export class PeriodForm {
  /** The period the page shows now, or `null` for the starting period. */
  readonly period = input<string | null>(null);
  /** What the empty field stands for, such as the starting period the API chose. */
  readonly placeholder = input('MM-YYYY');
  readonly loading = input(false);

  readonly chosen = output<string | null>();

  protected readonly form = inject(NonNullableFormBuilder).group({
    period: ['', Validators.pattern(PERIOD_PATTERN)],
  });

  constructor() {
    effect(() => {
      this.form.controls.period.setValue(this.period() ?? '', { emitEvent: false });
    });
  }

  protected submit(): void {
    if (this.form.valid) {
      this.chosen.emit(this.form.getRawValue().period || null);
    }
  }
}
