"use client";

import { CharacterBasic } from "../interfaces/character.interface";
import { useState, useRef } from "react";
import { getElementColor } from "../utils/color.utils";

interface CharacterCardProps {
  character: CharacterBasic;
}

export function CharacterCard({ character }: CharacterCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [rotate, setRotate] = useState({ x: 0, y: 0 });
  const cardRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2;
    const y = e.clientY - rect.top - rect.height / 2;

    const rotateX = -(y / rect.height) * 30;
    const rotateY = (x / rect.width) * 30;

    setRotate({ x: rotateX, y: rotateY });
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    setRotate({ x: 0, y: 0 });
  };

  const themeColor = getElementColor(character.element);

  return (
    <div
      className={`relative h-82 w-full cursor-pointer transition-all duration-300 ${isHovered ? "z-50" : "z-10"}`}
      style={{ perspective: "1000px" }}
    >
      <div
        ref={cardRef}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={handleMouseLeave}
        onMouseMove={handleMouseMove}
        className="w-full h-full relative flex flex-col justify-end"
        style={{
          transformStyle: "preserve-3d",
          transform: `rotateX(${rotate.x}deg) rotateY(${rotate.y}deg)`,
          transition: isHovered ? "transform 0.1s ease-out" : "transform 0.5s ease-out",
        }}
      >
        <div
          className="absolute inset-0 rounded-lg border bg-gray-900 overflow-hidden"
          style={{
            borderColor: themeColor,
            boxShadow: isHovered ? `0 20px 40px ${themeColor}40` : "none",
            transition: "box-shadow 0.3s ease",
          }}
        >
         
          <div className={`w-full h-full flex items-center justify-center transition-opacity duration-300 ${isHovered ? "opacity-10" : "opacity-100"}`}>
            <img src={character.preview} alt={character.name} />
          </div>
        </div>
        <div className="absolute inset-0 rounded-lg"></div>
        {isHovered && (
          <div
            className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none"
            style={{
              transform: "translateZ(80px)",
            }}
          >
            <img
              src={character.preview}
              alt={`${character.name} preview`}
              className="w-[125%] h-[125%] object-contain drop-shadow-2xl scale-125"
            />
          </div>
        )}

       
        <div
          className="absolute bottom-0 left-0 right-0 p-4 pt-12 z-20 flex flex-col items-center justify-center bg-gradient-to-t from-black via-[#0e1a19] to-transparent rounded-b-lg"
          style={{
            transform: "translateZ(40px)",
          }}
        >
          <h2 className="mt-4 font-semibold text-lg text-white text-center drop-shadow-md">
            {character.name}
          </h2>
          <p
            className="text-center text-sm font-medium mt-1 w-full drop-shadow-md"
            style={{ color: themeColor }}
          >
            {character.element} • {character.path}
          </p>
        </div>
      </div>
    </div>
  );
}