import { Bar, Doughnut, Line } from 'react-chartjs-2';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { getChartTokens } from './chartTokens.js';

ChartJS.register(
  ArcElement,
  BarElement,
  CategoryScale,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
);

const CHART_COMPONENTS = {
  bar: Bar,
  doughnut: Doughnut,
  line: Line,
};

export default function DirectorChartContent({ title, description, type = 'bar', data }) {
  const ChartComponent = CHART_COMPONENTS[type] || Bar;
  const colors = getChartTokens();
  const summary = data.labels
    .map((label, index) => {
      const values = data.datasets
        .map((dataset) => `${dataset.label}: ${dataset.data[index] ?? 0}`)
        .join(', ');
      return `${label}: ${values}`;
    })
    .join('; ');

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          color: colors.text,
          boxWidth: 12,
          padding: 16,
        },
      },
    },
    ...(type !== 'doughnut' && {
      scales: {
        x: {
          ticks: { color: colors.muted },
          grid: { display: false },
        },
        y: {
          beginAtZero: true,
          ticks: { color: colors.muted, precision: 0 },
          grid: { color: colors.border },
        },
      },
    }),
  };

  return (
    <article className="portal-card portal-chart-card">
      <h3 className="portal-section-title">{title}</h3>
      {description && <p className="portal-muted portal-chart-description">{description}</p>}
      {data.labels.length > 0 ? (
        <div className="portal-chart-frame">
          <ChartComponent
            data={data}
            options={options}
            role="img"
            aria-label={`${title}. ${summary}`}
          />
        </div>
      ) : (
        <p className="portal-muted">There is not enough data to chart yet.</p>
      )}
    </article>
  );
}
