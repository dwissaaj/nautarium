"use client";

import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";

import { Button, Card, Chip, Typography } from "@heroui/react";

import {
  CheckCircle2,
  CircleAlert,
  LoaderCircle,
  Play,
} from "lucide-react";

type ConnectionStatus = "idle" | "connecting" | "connected" | "error";

export default function PythonConnectionTest() {
  const [status, setStatus] = useState<ConnectionStatus>("idle");
  const [message, setMessage] = useState("");
  const [echoResponse, setEchoResponse] = useState("");

  async function testConnection() {
    setStatus("connecting");
    setMessage("");
    setEchoResponse("");

    try {
      const ping = await invoke<string>("ping_python");

      setMessage(ping);

      const response = await invoke<string>("run_python", {
        message: "Hello from Nautarium",
      });

      setEchoResponse(response);
      setStatus("connected");
    } catch (error) {
      setStatus("error");
      setMessage(
        error instanceof Error ? error.message : String(error)
      );
    }
  }

  return (
    <Card className="flex flex-col gap-4 p-4">
      <div className="flex items-center justify-between">
        <Typography type="h3" className="font-semibold">
          Python Connection
        </Typography>

        <Chip
          color={
            status === "connected"
              ? "success"
              : status === "error"
                ? "danger"
                : "default"
          }
        >
          {status === "idle" && "Not tested"}
          {status === "connecting" && "Connecting"}
          {status === "connected" && "Connected"}
          {status === "error" && "Connection failed"}
        </Chip>
      </div>

      <Typography type="body" className="text-default-500">
        Test communication between Nautarium Rust and the persistent
        Python worker.
      </Typography>

      <Button
        className="w-full"
        onPress={testConnection}
        isDisabled={status === "connecting"}
      >
        {status === "connecting" ? (
          <LoaderCircle className="size-4 animate-spin" />
        ) : (
          <Play className="size-4" />
        )}

        {status === "connecting" ? "Testing connection..." : "Test Connection"}
      </Button>

      {status !== "idle" && status !== "connecting" && (
        <div className="flex flex-col gap-3 border-t border-default-200 pt-3">
          <div className="flex items-start gap-2">
            {status === "connected" ? (
              <CheckCircle2 className="mt-0.5 size-4 text-success" />
            ) : (
              <CircleAlert className="mt-0.5 size-4 text-danger" />
            )}

            <div className="flex min-w-0 flex-col gap-1">
              <Typography className="font-medium">
                Ping response
              </Typography>
              <Typography type="body" className="break-all text-default-500">
                {message}
              </Typography>
            </div>
          </div>

          {echoResponse && (
            <div className="flex flex-col gap-1">
              <Typography className="font-medium">
                Echo response
              </Typography>
              <Typography
                type="body"
                className="break-all text-default-500"
              >
                {echoResponse}
              </Typography>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}