import { Canvas, CanvasRenderingContext2D, createCanvas } from "canvas";

export class Canva {
  canvas: Canvas;
  context: CanvasRenderingContext2D;
  width: number;
  height: number;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.canvas = createCanvas(this.width, this.height);
    this.context = this.canvas.getContext('2d');
  }

  fillBackground(color: string) {
    this.context.fillStyle = color;
    this.context.fillRect(0, 0, this.width, this.height);
  }

  drawRow(y: number, alignRight: boolean, ...elements: any[]) {
    const row = new Row(this, y, alignRight);
    const elementList = !!alignRight ? elements.reverse() : elements;
    for (const element of elementList) {
      row.draw(element);
    }
  }

  newRow(y: number, alignRight: boolean = false): Row {
    return new Row(this, y, alignRight);
  }
}

class Row {
  canva: Canva;
  y: number;
  padding: number;
  alignRight: boolean;

  constructor(canva: Canva, y: number, alignRight: boolean) {
    this.canva = canva;
    this.y = y;
    this.padding = 0;
    this.alignRight = alignRight || false;
  }

  draw(element: any) {
    switch (element.type) {
      case 'space':
        this.drawSpace(element.params);
        break;
      case 'text':
        this.drawText(element.params);
        break;
      case 'circle':
        this.drawCircle(element.params);
        break;
      default:
        // TODO: OMG handle error?
        break;
    }
  }

  /* Internal */

  calX(itemWidth: number): number {
    const x = this.alignRight ? this.canva.width - this.padding - itemWidth : this.padding
    return x
  }

  drawSpace(params: { space: number }) {
    this.padding += params.space;
  }

  drawText(params: { text: string, font: string, color: string }) {
    const { text, font, color } = params;
    this.canva.context.fillStyle = color || this.canva.context.fillStyle;
    this.canva.context.font = font || this.canva.context.font;

    const textWidth = this.canva.context.measureText(text).width;
    const x = this.calX(textWidth);
    this.padding += textWidth;

    this.canva.context.fillText(text, x, this.y);
  }

  drawCircle(params: { radius: number, color: string }) {
    const { radius, color } = params;
    this.canva.context.fillStyle = color;
    const x = this.calX(radius);
    this.padding += radius * 2;
    this.canva.context.beginPath();
    this.canva.context.arc(x, this.y - radius, radius, 0, Math.PI * 2);
    this.canva.context.fill();
  }
}
