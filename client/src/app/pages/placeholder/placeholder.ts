import { Component, input } from '@angular/core';

@Component({
  selector: 'app-placeholder',
  templateUrl: './placeholder.html',
})
export class Placeholder {
  readonly heading = input('In arrivo');
}