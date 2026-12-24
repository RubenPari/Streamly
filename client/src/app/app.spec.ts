import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the brand and the TMDB attribution', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('header')?.textContent).toContain('Streamly');
    expect(el.querySelector('footer')?.textContent).toContain(
      'This product uses the TMDB API but is not endorsed or certified by TMDB.',
    );
    expect(el.querySelector('footer')?.textContent).toContain('Watch provider data powered by JustWatch.');
  });
});