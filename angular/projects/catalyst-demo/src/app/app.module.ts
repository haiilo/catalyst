import { NgModule, provideZoneChangeDetection } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { BrowserModule } from '@angular/platform-browser';
import { CatalystModule, CAT_DIALOG_SIZE_TOKEN } from '../../../catalyst/src';
import { FormlyModule } from '@ngx-formly/core';
import { CatalystFormlyModule } from '../../../catalyst-formly/src';
import { AppComponent } from './app.component';
import { DialogComponent } from './dialog/dialog.component';
import { SchemeColorsDemoComponent } from './scheme-colors/scheme-colors-demo.component';

@NgModule({
  imports: [
    BrowserModule,
    ReactiveFormsModule,
    FormlyModule.forRoot(),
    CatalystModule.forRoot(),
    CatalystFormlyModule,
    FormsModule,
    SchemeColorsDemoComponent
  ],
  declarations: [AppComponent, DialogComponent],
  providers: [
    {
      provide: CAT_DIALOG_SIZE_TOKEN,
      useValue: {
        small: '400px',
        medium: '600px',
        large: '800px',
        default: '500px'
      }
    },
    provideZoneChangeDetection()
  ],
  bootstrap: [AppComponent]
})
export class AppModule {}
