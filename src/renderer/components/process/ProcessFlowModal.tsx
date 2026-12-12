import { lazy, Suspense, useState } from "react";
import { Button, Center, Loader, Modal } from "@mantine/core";
import { IconSitemap } from "@tabler/icons-react";
import type { Process } from "../../../shared/types";

const ProcessFlow = lazy(() => import("./ProcessFlow"));

export function ProcessFlowModal({
  process,
  edit,
}: {
  process: Process;
  edit: (recipe: (draft: Process) => void) => void;
}) {
  const [opened, setOpened] = useState(false);

  return (
    <>
      <Button size="xs" variant="light" leftSection={<IconSitemap size={15} />} onClick={() => setOpened(true)}>
        Open flow
      </Button>
      <Modal
        opened={opened}
        onClose={() => setOpened(false)}
        title={`Flow · ${process.name || "Untitled process"}`}
        size={1120}
        radius="lg"
        centered
        closeOnClickOutside={false}
      >
        {opened && (
          <Suspense fallback={<Center h="60vh"><Loader aria-label="Loading process flow" /></Center>}>
            <ProcessFlow process={process} edit={edit} />
          </Suspense>
        )}
      </Modal>
    </>
  );
}
