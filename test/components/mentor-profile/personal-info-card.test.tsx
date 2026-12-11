import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PersonalInfoCard } from "@/components/mentor-profile/personal-info-card";
import { SESSION_QUERY_KEY } from "@/components/providers/session-provider";
import { MENTOR_PROFILE_QUERY_KEY } from "@/hooks/use-mentor-profile";
import type { UserProfile } from "@/interfaces/user-profile";
import { getUserProfile, saveUserProfile } from "@/lib/client/user-profile";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/user-profile", () => ({
  getUserProfile: vi.fn(),
  saveUserProfile: vi.fn(),
}));

const stored: UserProfile = {
  id: "mentor-1",
  fullName: "Nihan Öztürk",
  email: "nihan@teknokent.demo",
  jobTitle: "Design Lead",
  phone: "+905321234567",
  bio: "On iki yıldır ürün tasarlıyorum.",
  linkedinUrl: "https://linkedin.com/in/nihan",
  expertise: ["UX Stratejisi", "Fiyatlandırma"],
};

async function openForm(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    await screen.findByRole("button", { name: "Kişisel bilgiler düzenle" }),
  );
}

function card() {
  return renderWithQueryClient(<PersonalInfoCard email={stored.email} />);
}

describe("PersonalInfoCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getUserProfile).mockResolvedValue(stored);
    vi.mocked(saveUserProfile).mockImplementation((input) =>
      Promise.resolve({ ...stored, ...input }),
    );
  });

  it("shows the name, e-mail, phone and LinkedIn", async () => {
    card();

    for (const value of [
      "Nihan Öztürk",
      "nihan@teknokent.demo",
      "+905321234567",
      "https://linkedin.com/in/nihan",
    ]) {
      expect(await screen.findByText(value)).toBeInTheDocument();
    }
  });

  it("sends the stored fields it does not show back with a changed phone, so none is cleared", async () => {
    const user = userEvent.setup();
    card();
    await openForm(user);

    const phone = screen.getByLabelText("Telefon");
    await user.clear(phone);
    await user.type(phone, "0533 765 43 21");
    await user.click(screen.getByRole("button", { name: "Kaydet" }));

    await waitFor(() =>
      expect(saveUserProfile).toHaveBeenCalledExactlyOnceWith({
        fullName: "Nihan Öztürk",
        jobTitle: "Design Lead",
        phone: "05337654321",
        bio: "On iki yıldır ürün tasarlıyorum.",
        linkedinUrl: "https://linkedin.com/in/nihan",
        expertise: ["UX Stratejisi", "Fiyatlandırma"],
      }),
    );
  });

  it("saves a new name beside a number stored with spaces", async () => {
    vi.mocked(getUserProfile).mockResolvedValue({
      ...stored,
      phone: "+90 532 123 45 67",
    });
    const user = userEvent.setup();
    card();
    await openForm(user);

    await user.type(screen.getByLabelText("Ad soyad"), " Ak");
    await user.click(screen.getByRole("button", { name: "Kaydet" }));

    await waitFor(() =>
      expect(saveUserProfile).toHaveBeenCalledWith(
        expect.objectContaining({
          fullName: "Nihan Öztürk Ak",
          phone: "+905321234567",
        }),
      ),
    );
  });

  it("removes the phone number with null, as the backend refuses an empty one", async () => {
    const user = userEvent.setup();
    card();
    await openForm(user);

    await user.clear(screen.getByLabelText("Telefon"));
    await user.click(screen.getByRole("button", { name: "Kaydet" }));

    await waitFor(() =>
      expect(saveUserProfile).toHaveBeenCalledWith(
        expect.objectContaining({ phone: null }),
      ),
    );
  });

  it("closes after a save with the new name, and refreshes the top bar and the mentor profile", async () => {
    const user = userEvent.setup();
    const { queryClient } = card();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    await openForm(user);

    const name = screen.getByLabelText("Ad soyad");
    expect(name).toHaveFocus();
    await user.clear(name);
    await user.type(name, "Nihan Ak");
    await user.click(screen.getByRole("button", { name: "Kaydet" }));

    expect(await screen.findByText("Nihan Ak")).toBeInTheDocument();
    expect(screen.queryByLabelText("Ad soyad")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Kişisel bilgiler düzenle" }),
    ).toHaveFocus();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: SESSION_QUERY_KEY });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: MENTOR_PROFILE_QUERY_KEY,
      exact: true,
    });
  });

  it("leaves the e-mail out of the form, as it is the sign-in address", async () => {
    const user = userEvent.setup();
    card();
    await openForm(user);

    expect(
      screen
        .getAllByRole("textbox")
        .map((input) => input.getAttribute("value")),
    ).toEqual([stored.fullName, stored.phone, stored.linkedinUrl]);
    expect(
      screen.getByText("E-posta, giriş adresin olduğu için değiştirilemez."),
    ).toBeInTheDocument();
  });

  it("holds the save while the name is empty or the number is too short", async () => {
    const user = userEvent.setup();
    card();
    await openForm(user);

    await user.clear(screen.getByLabelText("Ad soyad"));
    await user.clear(screen.getByLabelText("Telefon"));
    await user.type(screen.getByLabelText("Telefon"), "123");

    expect(screen.getAllByRole("alert")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Kaydet" })).toBeDisabled();
  });

  it("drops the edits on Vazgeç", async () => {
    const user = userEvent.setup();
    card();
    await openForm(user);

    await user.type(screen.getByLabelText("Ad soyad"), " X");
    await user.click(screen.getByRole("button", { name: "Vazgeç" }));

    expect(screen.getByText("Nihan Öztürk")).toBeInTheDocument();
    expect(saveUserProfile).not.toHaveBeenCalled();
  });

  it("keeps the form open with the reason when the save is refused", async () => {
    const user = userEvent.setup();
    vi.mocked(saveUserProfile).mockRejectedValue(new Error("Kaydedilemedi."));
    card();
    await openForm(user);

    await user.type(screen.getByLabelText("Ad soyad"), " Ak");
    await user.click(screen.getByRole("button", { name: "Kaydet" }));

    const form = screen.getByLabelText("Ad soyad").closest("form");
    expect(form).not.toBeNull();
    expect(
      await within(form ?? document.body).findByText("Kaydedilemedi."),
    ).toBeInTheDocument();
  });

  it("says when the details cannot be loaded", async () => {
    vi.mocked(getUserProfile).mockRejectedValue(new Error("x"));
    card();

    expect(
      await screen.findByText("Bilgiler yüklenemedi."),
    ).toBeInTheDocument();
  });
});
