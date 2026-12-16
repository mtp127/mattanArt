// Video attributes browsers support that Astro's types don't list yet
declare namespace astroHTML.JSX {
	interface VideoHTMLAttributes {
		controlslist?: string;
		disableremoteplayback?: boolean;
	}
}
