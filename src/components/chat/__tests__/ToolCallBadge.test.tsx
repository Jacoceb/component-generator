import { describe, test, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { ToolCallBadge, getToolCallLabel } from "../ToolCallBadge";

afterEach(() => {
  cleanup();
});

describe("getToolCallLabel", () => {
  test("str_replace_editor create", () => {
    expect(getToolCallLabel("str_replace_editor", { command: "create", path: "/App.jsx" })).toBe("Creating /App.jsx");
  });

  test("str_replace_editor str_replace", () => {
    expect(getToolCallLabel("str_replace_editor", { command: "str_replace", path: "/components/Card.jsx" })).toBe("Editing /components/Card.jsx");
  });

  test("str_replace_editor insert", () => {
    expect(getToolCallLabel("str_replace_editor", { command: "insert", path: "/App.jsx" })).toBe("Editing /App.jsx");
  });

  test("str_replace_editor view", () => {
    expect(getToolCallLabel("str_replace_editor", { command: "view", path: "/App.jsx" })).toBe("Reading /App.jsx");
  });

  test("str_replace_editor unknown command falls back to Editing", () => {
    expect(getToolCallLabel("str_replace_editor", { command: "undo_edit", path: "/App.jsx" })).toBe("Editing /App.jsx");
  });

  test("file_manager rename", () => {
    expect(getToolCallLabel("file_manager", { command: "rename", path: "/old.jsx", new_path: "/new.jsx" })).toBe("Renaming /old.jsx → /new.jsx");
  });

  test("file_manager delete", () => {
    expect(getToolCallLabel("file_manager", { command: "delete", path: "/App.jsx" })).toBe("Deleting /App.jsx");
  });

  test("unknown tool returns tool name", () => {
    expect(getToolCallLabel("some_other_tool", {})).toBe("some_other_tool");
  });
});

describe("ToolCallBadge", () => {
  test("shows spinner when state is call", () => {
    const { container } = render(
      <ToolCallBadge toolName="str_replace_editor" args={{ command: "create", path: "/App.jsx" }} state="call" />
    );
    expect(screen.getByText("Creating /App.jsx")).toBeDefined();
    expect(container.querySelector(".animate-spin")).toBeDefined();
  });

  test("shows spinner when state is partial-call", () => {
    const { container } = render(
      <ToolCallBadge toolName="str_replace_editor" args={{ command: "create", path: "/App.jsx" }} state="partial-call" />
    );
    expect(container.querySelector(".animate-spin")).toBeDefined();
  });

  test("shows green dot when state is result", () => {
    const { container } = render(
      <ToolCallBadge toolName="str_replace_editor" args={{ command: "create", path: "/App.jsx" }} state="result" />
    );
    expect(screen.getByText("Creating /App.jsx")).toBeDefined();
    expect(container.querySelector(".bg-emerald-500")).toBeDefined();
    expect(container.querySelector(".animate-spin")).toBeNull();
  });

  test("renders correct label for file_manager delete", () => {
    render(
      <ToolCallBadge toolName="file_manager" args={{ command: "delete", path: "/old.jsx" }} state="result" />
    );
    expect(screen.getByText("Deleting /old.jsx")).toBeDefined();
  });
});
