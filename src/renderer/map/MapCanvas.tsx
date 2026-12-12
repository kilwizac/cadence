import { createContext, useContext, useLayoutEffect, useRef, useState, type Dispatch, type ReactNode, type RefObject, type SetStateAction } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Vector3, type Camera, type Group } from "three";
import { layoutLabels, type LabelBox } from "./labelLayout";

export type ProjectLabel = (anchor: Group, camera: Camera, size: { width: number; height: number }) => [number, number];
interface Label {
  kind: LabelBox["kind"];
  selected?: boolean;
  project?: ProjectLabel;
  children: ReactNode;
}
type Labels = Map<Group, Label & { element: RefObject<HTMLDivElement | null> }>;
const LabelContext = createContext<Dispatch<SetStateAction<Labels>> | null>(null);

export function MapCanvas({ children, showLabels }: { children: ReactNode; showLabels: boolean }) {
  const [labels, setLabels] = useState<Labels>(() => new Map());
  return (
    <>
      <Canvas orthographic shadows="percentage" flat frameloop="demand" dpr={[1, 2]}
        camera={{ position: [20, 20, 20], zoom: 40, near: 0.1, far: 200 }}>
        <LabelContext value={setLabels}>{children}</LabelContext>
        <ProjectLabels labels={labels} showLabels={showLabels} />
      </Canvas>
      <div className="map-overlay">
        {Array.from(labels, ([anchor, label]) => (
          <div className="map-anchor" key={anchor.uuid} ref={label.element}>
            {label.children}
          </div>
        ))}
      </div>
    </>
  );
}

export function MapLabel({ position, kind, selected, project, children }: Label & { position: [number, number, number] }) {
  const setLabels = useContext(LabelContext)!;
  const group = useRef<Group>(null);
  const element = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const anchor = group.current!;
    setLabels((labels) => new Map(labels).set(anchor, { element, kind, selected, project, children }));
  }, [setLabels, kind, selected, project, children]);
  useLayoutEffect(() => {
    const anchor = group.current!;
    return () => setLabels((labels) => {
      const next = new Map(labels);
      next.delete(anchor);
      return next;
    });
  }, [setLabels]);
  return <group ref={group} position={position} />;
}

function ProjectLabels({ labels, showLabels }: { labels: Labels; showLabels: boolean }) {
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => invalidate(), [invalidate, labels, showLabels]);
  useFrame(({ camera, size }) => {
    camera.updateMatrixWorld();
    const point = new Vector3();
    const boxes: (LabelBox & { node: HTMLDivElement })[] = [];
    for (const [anchor, label] of labels) {
      const node = label.element.current;
      if (!node) continue;
      const { offsetWidth: width, offsetHeight: height } = node;
      if (!width || !height) continue;
      anchor.updateWorldMatrix(true, false);
      if (!label.project) point.setFromMatrixPosition(anchor.matrixWorld).project(camera);
      const [x, y] = label.project?.(anchor, camera, size) ?? [(1 + point.x) * size.width / 2, (1 - point.y) * size.height / 2];
      boxes.push({ node, kind: label.kind, selected: label.selected, x: Math.round(x), y: Math.round(y), width, height });
    }
    for (const [index, { box, left, top, hidden }] of layoutLabels(boxes, size).entries()) {
      const { node, x, y, height } = box;
      node.style.transform = `translate3d(${left}px, ${top}px, 0)`;
      node.style.setProperty("--label-order", String(-index));
      node.toggleAttribute("data-overlap", hidden);
      if (box.kind !== "flow") {
        node.style.setProperty("--stem-x", `${x - left}px`);
        node.style.setProperty("--stem-height", `${Math.max(0, y - height - top)}px`);
      }
    }
  });
  return null;
}
