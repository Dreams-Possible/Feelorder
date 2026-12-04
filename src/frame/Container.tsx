import type { ReactNode } from "react";

type ContainerTag = "section" | "aside" | "nav" | "main" | "div" | "footer";

interface ContainerProps {
  as: ContainerTag;
  name: string;
  className: string;
  children?: ReactNode;
}

// 容器的基组件：所有区域共用同一套语义和布局入口。
export function Container({ as: Tag, name, className, children }: ContainerProps) {
  return (
    <Tag className={`container ${className}`} aria-label={name}>
      {children}
    </Tag>
  );
}
