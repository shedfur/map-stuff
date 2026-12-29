export type AtlasInfo = {
  events?: Milestone[];
  verified?: string;
  officialKm?: number;
  revision?: string;
  _id: string;
  name: string;
  shortName?: string;
  description?: string;
  facts?: { label: string; value: string }[];
  source?: string;
};
export type Category = AtlasInfo & {
  projectLabel: string;
  componentLabel?: string;
  color?: string;
};
export type Project = AtlasInfo & {
  category: string;
  authority?: string;
  role?: "route" | "network";
};
export type Component = AtlasInfo & {
  project: string;
  role?: "route" | "package";
};
export type Layer = {
  events?: Milestone[];
  verified?: string;
  officialKm?: number;
  metrics?: Measurement & { regions: Record<string, Measurement> };
  _id: string;
  category: string;
  project: string;
  component?: string;
  routeId?: string;
  name: string;
  status: "completed" | "uc" | "proposed";
  revision?: string;
};
export type AtlasView = {
  directory: boolean;
  categories: Category[];
  projects: Project[];
  components: Component[];
  layers: Layer[];
  category?: Category;
  item?: Project;
  part?: Component;
};

export type Milestone = {
  date: string;
  title: string;
  source?: string;
  planned?: boolean;
  status?: Layer["status"];
};
export type Measurement = { km: number; count: number };
