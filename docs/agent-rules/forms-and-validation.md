# Forms & Validation Rules (Read On Demand)

> **When to read:** Building or modifying any form using `react-hook-form`, `zod`, or file uploads.

---

## 1. Zod + React Hook Form (`schemas.ts`)

Use `react-hook-form` with `@hookform/resolvers/zod` and keep schemas simple.

Avoid Zod features that create mismatched input/output types with `zodResolver`:
1. **DO NOT use `z.coerce`.** Inputs are strings by default. Use `z.union([z.string(), z.number()])` with `.refine()` for validation, and cast explicitly in `onSubmit`.
2. **DO NOT use `.transform()`** in form schemas.
3. **DO NOT use `.default()`** in form schemas. Set defaults in `useForm({ defaultValues })` only.
4. Cast the submit handler argument if needed:
   ```tsx
   <form onSubmit={handleSubmit((data) => onSubmit(data as unknown as YourFormValues))}>
   ```
5. Always export the form values type from `schemas.ts` using `z.infer<typeof yourSchema>`.

---

## 2. File Uploads (`FormData`)

- When a request includes files (e.g., avatars, review images, listing photos), use `FormData` and **do NOT** set the `Content-Type` header manually (the browser sets the multipart boundary).
- Append file arrays with indexed keys:
  ```ts
  formData.append(`images[${index}]`, file);
  ```
