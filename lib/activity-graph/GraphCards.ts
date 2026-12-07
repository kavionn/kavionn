import { createGraph, ChartOptions } from './createChart.js';
import { graphSvg } from './svgs.js';
import { Colors, ContributionDay } from './types.js';

export class Card {
    constructor(
        private readonly height: number,
        private readonly width: number,
        private readonly radius: number,
        private readonly colors: Colors,
        private readonly title = '',
        private readonly area = false,
        private readonly showGrid = true,
    ) {}

    private getOptions(compact: boolean): ChartOptions {
        return {
            width: this.width,
            height: this.height,
            axisY: {
                title: compact ? '' : 'Contributions',
                onlyInteger: true,
                offset: compact ? 36 : 70,
                labelOffset: {
                    x: 0,
                    y: 4.5,
                },
                low: 0,
                scaleMinSpace: compact ? 32 : 20,
                showGrid: this.showGrid,
            },
            axisX: {
                title: compact ? '' : 'Days',
                offset: compact ? 30 : 50,
                labelOffset: {
                    x: compact ? 0 : -4.5,
                    y: 0,
                },
                showGrid: this.showGrid,
                labelInterval: compact ? 7 : 1,
            },
            chartPadding: {
                top: compact ? 54 : 80,
                right: compact ? 24 : 50,
                bottom: compact ? 12 : 20,
                left: compact ? 6 : 20,
            },
            showArea: this.area,
        };
    }

    /** Unused Code ref #85 */
    // private getContrubutionDates() {
    //     const days = [];
    //     for (const date = new Date(); days.length < 31; date.setDate(date.getUTCDate() - 1)) {
    //         const current = new Date(date);
    //         days.push(
    //             current.toLocaleString('default', { month: 'short' }) +
    //                 ' ' +
    //                 current.getUTCDate().toString()
    //         );
    //     }

    //     return days.reverse();
    // }

    async buildGraph(days: ContributionDay[], compact = false): Promise<string> {
        //Options to pass in createGraph function
        const options = this.getOptions(compact);

        const line = createGraph(
            options,
            days.map((day) => day.date),
            days.map((day) => day.contributionCount),
        );

        //Arguments to construct graphs with rect and other options
        const args = {
            height: this.height,
            width: this.width,
            colors: this.colors,
            title: this.title,
            radius: this.radius,
            line,
            compact,
        };

        return graphSvg(args);
    }
}
