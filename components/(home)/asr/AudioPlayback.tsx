import { Typography } from "@heroui/react";
import React from "react";

export default function AudioFile() {
  return (
    <div className="p-4 border border-default-500 bg-background transition duration-300 hover:bg-accent/20 shadow-sm">
      <div className="flex flex-col gap-1">
        <Typography className="font-bold" type="h3">
          Load an audio file
        </Typography>

        <Typography className="font-normal" >
          Support audio file maximum 3GB, make sure use high quality computer to processing 
          data
        </Typography>
      </div>
    </div>
  );
}
