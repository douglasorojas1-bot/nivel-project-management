declare module 'canvg' {
  export interface CanvgRenderOptions {
    ignoreAnimation?: boolean;
    ignoreDimensions?: boolean;
    ignoreClear?: boolean;
    enableRedraw?: boolean;
  }

  export interface CanvgInstance {
    render(): Promise<void>;
    resize(width: number, height: number, preserveAspectRatio?: string): void;
  }

  export const Canvg: {
    from(
      context: CanvasRenderingContext2D,
      svg: string,
      options?: CanvgRenderOptions
    ): Promise<CanvgInstance>;
  };
}

