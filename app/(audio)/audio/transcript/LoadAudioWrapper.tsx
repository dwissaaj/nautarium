"use client"
import { useAudioFile } from "@/app/lib/audio/use-audio-file";
import { useTranscriptHandler } from "@/app/lib/audio/use-transcript-handler";
import { Button, Card, Input, Typography, Drawer } from "@heroui/react";
import { Database, FilePlus2, FolderOpen, FolderPlus } from "lucide-react";

export default function LoadAudioWrapper() {
  const { audioPath, isSelecting, handleSelectAudio, clearAudioFile } =
    useAudioFile();

  const audioFileName = audioPath ? audioPath.split(/[\\/]/).pop() : null;

  return (
    <div>
      <section className="font-mono grid gap-4 md:grid-cols-2">
        <Card className="border border-default-500 bg-background transition  duration-300 hover:bg-accent/20 shadow-sm">
          <Card.Header className="flex flex-row items-center gap-3 px-5 pt-5">
            <div className="flex flex-col gap-1">
              <Typography className="font-semibold" type="h3">
                Load an audio file
              </Typography>
              <Typography className="font-semibold" type="h6">
                Find your dataset, need a mp3 extenstion
              </Typography>
            </div>
          </Card.Header>

          <Card.Content className="space-y-4 px-5 py-5">
            <Drawer>
              <Button variant="primary">Load Data</Button>
              <Drawer.Backdrop>
                <Drawer.Content placement="right">
                  <Drawer.Dialog>
                    <Drawer.Header>
                      <Drawer.Heading>Load Trancript </Drawer.Heading>
                    </Drawer.Header>
                    <Drawer.Body className="flex flex-col gap-4">
                      <p>Find Your dataset</p>
                      <Button
                        className="w-full"
                        onPress={handleSelectAudio}
                        isDisabled={isSelecting}
                      >
                        <FolderOpen className="size-4" />
                        {isSelecting
                          ? "Selecting audio..."
                          : "Browse audio files"}
                      </Button>
                    </Drawer.Body>
                    <Drawer.Footer>
                      <Button slot="close" variant="secondary">
                        Cancel
                      </Button>
                      <Button slot="close">Confirm</Button>
                    </Drawer.Footer>
                  </Drawer.Dialog>
                </Drawer.Content>
              </Drawer.Backdrop>
            </Drawer>
          </Card.Content>
        </Card>
      </section>
    </div>
  );
}
