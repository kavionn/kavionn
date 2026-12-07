export interface Colors {
    areaColor: string;
    bgColor: string;
    borderColor: string;
    color: string;
    titleColor: string;
    lineColor: string;
    pointColor: string;
}

export interface ContributionDay {
    contributionCount: number;
    date: string;
}

export interface GraphArgs {
    height: number;
    width: number;
    colors: Colors;
    title: string;
    radius: number;
    line: string;
    compact?: boolean;
}
