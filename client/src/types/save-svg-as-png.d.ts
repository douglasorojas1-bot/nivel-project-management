declare module 'save-svg-as-png' {
  export interface SaveSvgAsPngOptions {
    backgroundColor?: string;
    encoderType?: string;
    encoderOptions?: number;
    scale?: number;
    width?: number;
    height?: number;
    left?: number;
    top?: number;
    responsive?: boolean;
    keepOutsideViewport?: boolean;
    canvg?: {
      ignoreAnimation?: boolean;
      ignoreDimensions?: boolean;
      enableRedraw?: boolean;
      offsetX?: number;
      offsetY?: number;
    };
    [key: string]: unknown;
  }

  export function saveSvgAsPng(
    element: SVGElement,
    filename: string,
    options?: SaveSvgAsPngOptions
  ): Promise<void>;

  export function svgAsPngUri(element: SVGElement, options?: SaveSvgAsPngOptions): Promise<string>;
  export function svgAsDataUri(element: SVGElement, options?: SaveSvgAsPngOptions): Promise<string>;
  export function svgAsBase64(element: SVGElement, options?: SaveSvgAsPngOptions): Promise<string>;
}
