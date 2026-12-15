import {
  Component, Input, OnChanges, OnInit,
  AfterViewInit, OnDestroy, ViewChild,
  ElementRef, SimpleChanges,
  ChangeDetectorRef
} from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { HttpClient } from '@angular/common/http';
import { Subscription } from 'rxjs';
import { environment } from '../../../env/env';


@Component({
  selector: 'app-orders-chart',
  standalone: true,
  imports: [MatCardModule],
  template: `
    <mat-card>
      <mat-card-header>
        <mat-card-title>{{ title }}</mat-card-title>
      </mat-card-header>
      <mat-card-content>
        <canvas #chartCanvas width="300" height="150"></canvas>
      </mat-card-content>
    </mat-card>
  `
})
export class OrdersChartComponent implements OnInit, OnChanges, AfterViewInit {
  @Input() dateRange = 'last 7 days';
  @ViewChild('chartCanvas') canvas!: ElementRef<HTMLCanvasElement>;

  title = 'This is the Title';
  orders: any[] = [];
  private sub?: Subscription;

  constructor(private http: HttpClient, private cdr: ChangeDetectorRef) { }

  ngOnInit() {
    this.title = 'Orders chart';
    this.loadOrders();
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['dateRange'] && !changes['dateRange'].firstChange) {
      this.loadOrders();
    }
  }

  loadOrders() {
    const token = localStorage.getItem('token');
    if (!token) return;
    const userId = JSON.parse(atob(token.split('.')[1])).id;

    this.sub = this.http.get<any[]>(`${environment.apiUrl}/api/orders/${userId}`)
      .subscribe(data => {
        // turn "last 7 days" into a cutoff date
        const days = this.dateRange === 'today' ? 0
          : this.dateRange === 'last 30 days' ? 30 : 7;

        const cutoff = new Date();
        cutoff.setDate(cutoff.getDate() - days);

        this.orders = data.filter(o => new Date(o.created_at) >= cutoff);
        this.cdr.detectChanges();
        this.drawChart();
      });
  }

  ngAfterViewInit() {
    this.drawChart();
  }

  drawChart() {
    const ctx = this.canvas.nativeElement.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 300, 150);

    const maxTotal = Math.max(...this.orders.map(o => o.total), 1);
    ctx.fillStyle = '#3f51b5'; // Material indigo, matches your theme

    this.orders.forEach((o, i) => {
      const h = (o.total / maxTotal) * 120;
      ctx.fillRect(i * 40 + 10, 150 - h, 30, h);
    });
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
    const ctx = this.canvas?.nativeElement.getContext('2d');
    ctx?.clearRect(0, 0, 300, 150);
  }
}