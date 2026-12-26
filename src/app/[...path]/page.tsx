import Atlas from "../Atlas";
export const dynamic = "force-dynamic";
export default function Page({ params }: { params: { path: string[] } }) {
  return <Atlas path={params.path.join("/")} />;
}
