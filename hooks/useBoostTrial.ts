import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { claimBoostTrial, getBoostTrial, type BoostTrialStatus } from "@/services/boost-trial.service";

export const BOOST_TRIAL_KEY = ["boost-trial"];

/** Progress towards (and state of) the owner's free first boost. */
export const useBoostTrial = (enabled = true) =>
  useQuery<BoostTrialStatus | null>({
    queryKey: BOOST_TRIAL_KEY,
    queryFn: getBoostTrial,
    enabled,
    staleTime: 1000 * 60 * 2,
    refetchOnWindowFocus: false,
  });

export const useClaimBoostTrial = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: claimBoostTrial,
    onSuccess: (status) => {
      qc.setQueryData(BOOST_TRIAL_KEY, status);
      qc.invalidateQueries({ queryKey: ["my-sponsorships"] });
    },
  });
};
